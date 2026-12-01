import { EntityTarget, FindOptionsWhere, ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { AppDataSource } from '../database/data-source';

/**
 * Company scoping helper. Every business query goes through here, so a user
 * can never read or change rows that belong to another company.
 */
export class ScopedRepository<T extends ObjectLiteral & { companyId: number }> {
  readonly repo: Repository<T>;

  constructor(entity: EntityTarget<T>, private companyId: number) {
    this.repo = AppDataSource.getRepository(entity);
  }

  /** Query builder that already has `WHERE alias.companyId = :companyId`. */
  qb(alias: string): SelectQueryBuilder<T> {
    return this.repo.createQueryBuilder(alias).where(`${alias}.companyId = :companyId`, { companyId: this.companyId });
  }

  where(extra: FindOptionsWhere<T> = {}): FindOptionsWhere<T> {
    return { ...extra, companyId: this.companyId } as FindOptionsWhere<T>;
  }

  findOne(extra: FindOptionsWhere<T>, relations: string[] = []) {
    return this.repo.findOne({ where: this.where(extra), relations });
  }

  find(extra: FindOptionsWhere<T> = {}, relations: string[] = []) {
    return this.repo.find({ where: this.where(extra), relations });
  }

  count(extra: FindOptionsWhere<T> = {}) {
    return this.repo.count({ where: this.where(extra) });
  }

  /** Creates an entity that is always stamped with the caller's company. */
  build(data: Partial<T>): T {
    return this.repo.create({ ...data, companyId: this.companyId } as unknown as T);
  }
}

export const scoped = <T extends ObjectLiteral & { companyId: number }>(entity: EntityTarget<T>, companyId: number) =>
  new ScopedRepository<T>(entity, companyId);
