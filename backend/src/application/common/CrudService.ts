import { Brackets, EntityTarget, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { scoped } from '../../infra/repositories/scoped';
import { NotFoundError } from '../../domain/errors';
import { auditService } from '../services/audit.service';
import { Ctx } from './context';
import { ListQuery, Paginated, pageMeta } from './listQuery';

export interface CrudConfig {
  /** Name used in error messages and audit logs, e.g. "Vehicle". */
  name: string;
  alias: string;
  /** Columns searched by ?search= (alias.property, may include joined relations). */
  searchFields: string[];
  /** Query keys allowed as exact-match filters, e.g. status, vehicleTypeId. */
  filterFields?: string[];
  /** Sort keys allowed in ?sortBy= mapped to the column path. */
  sortFields: Record<string, string>;
  defaultSort?: [string, 'ASC' | 'DESC'];
  /** Column used by ?from= & ?to= date filters. */
  dateField?: string;
  /** Relations to join. 'vehicleType' or nested 'trip.vehicle'. */
  relations?: string[];
}

type Scoped = ObjectLiteral & { id: number; companyId: number };

/**
 * Reusable list / get / create / update / delete for any company-scoped entity.
 * Handles pagination, search, filters, sorting, company scoping and audit logging.
 * Module services extend it and add their business rules.
 */
export class CrudService<T extends Scoped> {
  constructor(protected entity: EntityTarget<T>, protected cfg: CrudConfig) {}

  protected repo(ctx: Ctx) {
    return scoped<T>(this.entity, ctx.companyId);
  }

  protected baseQuery(ctx: Ctx): SelectQueryBuilder<T> {
    const a = this.cfg.alias;
    const qb = this.repo(ctx).qb(a);
    for (const rel of this.cfg.relations ?? []) {
      const path = rel.includes('.') ? rel : `${a}.${rel}`;
      qb.leftJoinAndSelect(path, rel.replace('.', '_'));
    }
    return qb;
  }

  /** Override to add role-based restrictions (e.g. drivers see only their own rows). */
  protected restrict(_qb: SelectQueryBuilder<T>, _ctx: Ctx): void {}

  async list(ctx: Ctx, q: ListQuery, extra?: (qb: SelectQueryBuilder<T>) => void): Promise<Paginated<T>> {
    const a = this.cfg.alias;
    const qb = this.baseQuery(ctx);
    this.restrict(qb, ctx);

    if (q.search && this.cfg.searchFields.length) {
      qb.andWhere(
        new Brackets((w) => {
          this.cfg.searchFields.forEach((f) => w.orWhere(`CAST(${f} AS TEXT) ILIKE :search`, { search: `%${q.search}%` }));
        }),
      );
    }

    for (const key of this.cfg.filterFields ?? []) {
      const value = q[key];
      if (value === undefined || value === '' || value === null) continue;
      const values = String(value).split(','); // ?status=available,on_trip
      qb.andWhere(`${a}.${key} IN (:...f_${key})`, { [`f_${key}`]: values });
    }

    if (this.cfg.dateField) {
      if (q.from) qb.andWhere(`${this.cfg.dateField} >= :from`, { from: q.from });
      if (q.to) qb.andWhere(`${this.cfg.dateField} < (CAST(:to AS date) + 1)`, { to: q.to });
    }

    extra?.(qb);

    const [defCol, defDir] = this.cfg.defaultSort ?? [`${a}.createdAt`, 'DESC'];
    const sortCol = q.sortBy && this.cfg.sortFields[q.sortBy] ? this.cfg.sortFields[q.sortBy] : defCol;
    const dir = q.sortOrder ? (q.sortOrder.toUpperCase() as 'ASC' | 'DESC') : q.sortBy ? 'ASC' : defDir;
    qb.orderBy(sortCol, dir).addOrderBy(`${a}.id`, 'DESC');

    qb.skip((q.page - 1) * q.limit).take(q.limit);
    const [data, total] = await qb.getManyAndCount();
    return { data, meta: pageMeta(q.page, q.limit, total) };
  }

  async get(ctx: Ctx, id: number): Promise<T> {
    const qb = this.baseQuery(ctx).andWhere(`${this.cfg.alias}.id = :id`, { id });
    this.restrict(qb, ctx);
    const row = await qb.getOne();
    if (!row) throw new NotFoundError(this.cfg.name);
    return row;
  }

  /** Plain load without relations (used before updates). */
  protected async load(ctx: Ctx, id: number): Promise<T> {
    const row = await this.repo(ctx).findOne({ id } as never);
    if (!row) throw new NotFoundError(this.cfg.name);
    return row;
  }

  async create(ctx: Ctx, data: Partial<T>): Promise<T> {
    const r = this.repo(ctx);
    const saved = await r.repo.save(r.build(data));
    await auditService.log(ctx, 'create', this.cfg.name, saved.id, null, saved);
    return this.get(ctx, saved.id);
  }

  async update(ctx: Ctx, id: number, data: Partial<T>): Promise<T> {
    const r = this.repo(ctx);
    const row = await this.load(ctx, id);
    const before = { ...row };
    const { companyId: _ignored, id: _id, ...safe } = data as Record<string, unknown>;
    r.repo.merge(row, safe as never);
    await r.repo.save(row);
    await auditService.log(ctx, 'update', this.cfg.name, id, before, row);
    return this.get(ctx, id);
  }

  async remove(ctx: Ctx, id: number): Promise<void> {
    const r = this.repo(ctx);
    const row = await this.load(ctx, id);
    await r.repo.remove(row);
    await auditService.log(ctx, 'delete', this.cfg.name, id, row, null);
  }
}
