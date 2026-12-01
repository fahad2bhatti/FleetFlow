import { z } from 'zod';
import { AppDataSource } from '../../infra/database/data-source';
import { Company, Role, User } from '../../domain/entities';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../domain/errors';
import { hashPassword } from '../../infra/security/password';
import { Ctx } from '../common/context';
import { ListQuery, pageMeta } from '../common/listQuery';
import { companySchema, userCreateSchema, userUpdateSchema } from '../dtos/schemas';
import { auditService } from './audit.service';
import { toPublicUser } from './auth.service';

// ===================================================================
// Companies (Super Admin). Not company-scoped: this is the tenant list itself.
// ===================================================================
export const companyService = {
  async list(q: ListQuery) {
    const qb = AppDataSource.getRepository(Company).createQueryBuilder('c');
    if (q.search) qb.where('(c.name ILIKE :s OR c.code ILIKE :s OR c.city ILIKE :s)', { s: `%${q.search}%` });
    qb.orderBy('c.name', 'ASC').skip((q.page - 1) * q.limit).take(q.limit);
    const [data, total] = await qb.getManyAndCount();
    const counts = await AppDataSource.getRepository(User)
      .createQueryBuilder('u')
      .select('u.companyId', 'companyId')
      .addSelect('COUNT(*)', 'users')
      .groupBy('u.companyId')
      .getRawMany();
    const map = new Map(counts.map((c) => [Number(c.companyId), Number(c.users)]));
    return { data: data.map((c) => ({ ...c, userCount: map.get(c.id) ?? 0 })), meta: pageMeta(q.page, q.limit, total) };
  },

  async get(id: number) {
    const c = await AppDataSource.getRepository(Company).findOne({ where: { id } });
    if (!c) throw new NotFoundError('Company');
    return c;
  },

  async create(ctx: Ctx, input: z.infer<typeof companySchema>) {
    const repo = AppDataSource.getRepository(Company);
    const c = await repo.save(repo.create(input));
    await auditService.log(ctx, 'create', 'Company', c.id, null, c);
    return c;
  },

  async update(ctx: Ctx, id: number, input: Partial<z.infer<typeof companySchema>>) {
    const repo = AppDataSource.getRepository(Company);
    const c = await this.get(id);
    if (id === ctx.companyId && input.isActive === false) throw new BusinessRuleError('You cannot disable your own company');
    const before = { ...c };
    repo.merge(c, input);
    await repo.save(c);
    await auditService.log(ctx, 'update', 'Company', id, before, c);
    return c;
  },

  async remove(ctx: Ctx, id: number) {
    if (id === ctx.companyId) throw new BusinessRuleError('You cannot delete your own company');
    const c = await this.get(id);
    await AppDataSource.getRepository(Company).remove(c);
    await auditService.log(ctx, 'delete', 'Company', id, c, null);
  },
};

// ===================================================================
// Users & roles (Super Admin)
// ===================================================================
async function roleByName(name: string) {
  const role = await AppDataSource.getRepository(Role).findOne({ where: { name: name as Role['name'] } });
  if (!role) throw new NotFoundError('Role');
  return role;
}

export const userService = {
  roles() {
    return AppDataSource.getRepository(Role).find({ order: { id: 'ASC' } });
  },

  async list(ctx: Ctx, q: ListQuery) {
    const qb = AppDataSource.getRepository(User)
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.role', 'role')
      .where('u.companyId = :c', { c: q.companyId ? Number(q.companyId) : ctx.companyId });
    if (q.search) qb.andWhere('(u.name ILIKE :s OR u.email ILIKE :s OR u.phone ILIKE :s)', { s: `%${q.search}%` });
    if (q.role) qb.andWhere('role.name IN (:...roles)', { roles: String(q.role).split(',') });
    if (q.isActive === 'true' || q.isActive === 'false') qb.andWhere('u.isActive = :a', { a: q.isActive === 'true' });
    const sort: Record<string, string> = { name: 'u.name', email: 'u.email', role: 'role.name', lastLoginAt: 'u.lastLoginAt', createdAt: 'u.createdAt' };
    qb.orderBy(sort[q.sortBy ?? ''] ?? 'u.name', (q.sortOrder?.toUpperCase() as 'ASC' | 'DESC') ?? 'ASC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    return { data: rows.map((u) => toPublicUser(u)), meta: pageMeta(q.page, q.limit, total) };
  },

  async get(_ctx: Ctx, id: number) {
    const user = await AppDataSource.getRepository(User).findOne({ where: { id }, relations: ['role'] });
    if (!user) throw new NotFoundError('User');
    return toPublicUser(user);
  },

  async create(ctx: Ctx, input: z.infer<typeof userCreateSchema>) {
    const repo = AppDataSource.getRepository(User);
    if (await repo.findOne({ where: { email: input.email } })) throw new ConflictError('This email is already registered');
    const role = await roleByName(input.role);
    const user = await repo.save(
      repo.create({
        companyId: input.companyId ?? ctx.companyId,
        roleId: role.id,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        isActive: input.isActive ?? true,
        passwordHash: await hashPassword(input.password),
      }),
    );
    user.role = role;
    await auditService.log(ctx, 'create', 'User', user.id, null, user);
    return toPublicUser(user);
  },

  async update(ctx: Ctx, id: number, input: z.infer<typeof userUpdateSchema>) {
    const repo = AppDataSource.getRepository(User);
    const user = await repo.findOne({ where: { id }, relations: ['role'] });
    if (!user) throw new NotFoundError('User');
    if (id === ctx.userId && (input.isActive === false || (input.role && input.role !== user.role.name))) {
      throw new BusinessRuleError('You cannot disable yourself or change your own role');
    }
    const before = { ...user, role: undefined };
    if (input.email && input.email !== user.email && (await repo.findOne({ where: { email: input.email } }))) {
      throw new ConflictError('This email is already registered');
    }
    if (input.role) {
      const role = await roleByName(input.role);
      user.roleId = role.id;
      user.role = role;
    }
    if (input.name !== undefined) user.name = input.name;
    if (input.email !== undefined) user.email = input.email;
    if (input.phone !== undefined) user.phone = input.phone ?? null;
    if (input.isActive !== undefined) user.isActive = input.isActive;
    if (input.companyId) user.companyId = input.companyId;
    if (input.password) user.passwordHash = await hashPassword(input.password);
    await repo.save(user);
    await auditService.log(ctx, 'update', 'User', id, before, { ...user, roleName: user.role.name });
    return toPublicUser(user);
  },

  async remove(ctx: Ctx, id: number) {
    if (id === ctx.userId) throw new BusinessRuleError('You cannot delete your own account');
    const repo = AppDataSource.getRepository(User);
    const user = await repo.findOne({ where: { id } });
    if (!user) throw new NotFoundError('User');
    await repo.remove(user);
    await auditService.log(ctx, 'delete', 'User', id, user, null);
  },
};
