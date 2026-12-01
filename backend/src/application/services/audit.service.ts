import { AppDataSource } from '../../infra/database/data-source';
import { AuditLog } from '../../domain/entities';
import { Ctx } from '../common/context';
import { ListQuery, Paginated, pageMeta } from '../common/listQuery';

const HIDDEN_KEYS = ['passwordHash', 'password', 'createdAt', 'updatedAt'];

/** Removes secrets and nested objects so only plain column values are stored. */
function clean(values?: object | null): Record<string, unknown> | null {
  if (!values) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) {
    if (HIDDEN_KEYS.includes(k)) continue;
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) continue; // skip relations
    out[k] = v;
  }
  return out;
}

/** For updates we keep only the fields that actually changed. */
function diff(oldV: Record<string, unknown> | null, newV: Record<string, unknown> | null) {
  if (!oldV || !newV) return { oldValues: oldV, newValues: newV };
  const o: Record<string, unknown> = {};
  const n: Record<string, unknown> = {};
  for (const key of Object.keys(newV)) {
    const a = oldV[key] instanceof Date ? (oldV[key] as Date).toISOString() : oldV[key];
    const b = newV[key] instanceof Date ? (newV[key] as Date).toISOString() : newV[key];
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      o[key] = a;
      n[key] = b;
    }
  }
  return { oldValues: o, newValues: n };
}

export const auditService = {
  async log(
    ctx: Partial<Ctx> | null,
    action: string,
    entity: string,
    entityId: number | string | null,
    oldValues?: object | null,
    newValues?: object | null,
  ): Promise<void> {
    try {
      const d = diff(clean(oldValues), clean(newValues));
      if (action === 'update' && d.newValues && Object.keys(d.newValues).length === 0) return; // nothing changed
      await AppDataSource.getRepository(AuditLog).insert({
        companyId: ctx?.companyId ?? null,
        userId: ctx?.userId ?? null,
        action,
        entity,
        entityId: entityId === null ? null : String(entityId),
        oldValues: d.oldValues as never,
        newValues: d.newValues as never,
        ipAddress: ctx?.ip ?? null,
      });
    } catch (err) {
      // Auditing must never break the main request
      console.error('[audit] failed to write log', err);
    }
  },

  async list(ctx: Ctx, q: ListQuery): Promise<Paginated<AuditLog>> {
    const qb = AppDataSource.getRepository(AuditLog)
      .createQueryBuilder('a')
      .leftJoin('a.user', 'user')
      .addSelect(['user.id', 'user.name', 'user.email'])
      .where('a.companyId = :companyId', { companyId: ctx.companyId });
    if (q.entity) qb.andWhere('a.entity = :entity', { entity: q.entity });
    if (q.entityId) qb.andWhere('a.entityId = :entityId', { entityId: String(q.entityId) });
    if (q.action) qb.andWhere('a.action = :action', { action: q.action });
    if (q.userId) qb.andWhere('a.userId = :userId', { userId: Number(q.userId) });
    if (q.from) qb.andWhere('a.createdAt >= :from', { from: q.from });
    if (q.to) qb.andWhere(`a.createdAt < (CAST(:to AS date) + 1)`, { to: q.to });
    if (q.search) qb.andWhere('(a.entity ILIKE :s OR a.action ILIKE :s OR user.name ILIKE :s)', { s: `%${q.search}%` });
    qb.orderBy('a.createdAt', 'DESC').skip((q.page - 1) * q.limit).take(q.limit);
    const [data, total] = await qb.getManyAndCount();
    return { data, meta: pageMeta(q.page, q.limit, total) };
  },

  /** Timeline of one record, e.g. every status change of a trip. */
  timeline(ctx: Ctx, entity: string, entityId: number) {
    return AppDataSource.getRepository(AuditLog)
      .createQueryBuilder('a')
      .leftJoin('a.user', 'user')
      .addSelect(['user.id', 'user.name'])
      .where('a.companyId = :companyId AND a.entity = :entity AND a.entityId = :entityId', {
        companyId: ctx.companyId,
        entity,
        entityId: String(entityId),
      })
      .orderBy('a.createdAt', 'ASC')
      .getMany();
  },
};
