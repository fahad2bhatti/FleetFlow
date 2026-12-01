import { z } from 'zod';
import { AppDataSource } from '../../infra/database/data-source';
import { Company, Driver, Role, User } from '../../domain/entities';
import { RoleName } from '../../domain/enums';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../../domain/errors';
import { hashPassword, verifyPassword } from '../../infra/security/password';
import { signToken } from '../../infra/security/jwt';
import { env } from '../../infra/config/env';
import { auditService } from './audit.service';
import { Ctx } from '../common/context';
import { changePasswordSchema, loginSchema, profileSchema, registerSchema } from '../dtos/schemas';

/** Public shape of a user (never includes the password hash). */
export function toPublicUser(u: User, driverId: number | null = null) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role?.name,
    companyId: u.companyId,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    driverId,
  };
}

async function driverIdFor(userId: number) {
  const d = await AppDataSource.getRepository(Driver).findOne({ where: { userId } });
  return d?.id ?? null;
}

export const authService = {
  /**
   * Self-registration. The new account joins the company given by companyCode
   * (or the default company) with the lowest-privilege role: driver.
   * A Super Admin can later change the role from the Users page.
   */
  async register(input: z.infer<typeof registerSchema>) {
    const users = AppDataSource.getRepository(User);
    if (await users.findOne({ where: { email: input.email } })) throw new ConflictError('This email is already registered');

    const code = (input.companyCode || env.defaultCompanyCode).toUpperCase();
    const company = await AppDataSource.getRepository(Company).findOne({ where: { code, isActive: true } });
    if (!company) throw new BadRequestError(`Company code "${code}" was not found`);

    const role = await AppDataSource.getRepository(Role).findOne({ where: { name: RoleName.DRIVER } });
    if (!role) throw new BadRequestError('Roles are missing. Run the seed script first.');

    const user = await users.save(
      users.create({
        companyId: company.id,
        roleId: role.id,
        name: input.name,
        email: input.email,
        phone: input.phone ?? null,
        passwordHash: await hashPassword(input.password),
      }),
    );
    user.role = role;
    await auditService.log({ companyId: company.id, userId: user.id }, 'register', 'User', user.id, null, user);
    const token = signToken({ sub: user.id, companyId: user.companyId, role: role.name });
    return { token, user: toPublicUser(user) };
  },

  async login(input: z.infer<typeof loginSchema>, ip?: string) {
    const users = AppDataSource.getRepository(User);
    const user = await users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .leftJoinAndSelect('u.role', 'role')
      .where('u.email = :email', { email: input.email })
      .getOne();
    // Same message for "no user" and "wrong password" so attackers can't find valid emails
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) throw new UnauthorizedError('Invalid email or password');
    if (!user.isActive) throw new UnauthorizedError('Your account is disabled. Contact the administrator.');

    await users.update(user.id, { lastLoginAt: new Date() });
    await auditService.log({ companyId: user.companyId, userId: user.id, ip }, 'login', 'User', user.id);
    const token = signToken({ sub: user.id, companyId: user.companyId, role: user.role.name });
    return { token, user: toPublicUser(user, await driverIdFor(user.id)) };
  },

  async me(ctx: Ctx) {
    const user = await AppDataSource.getRepository(User).findOne({ where: { id: ctx.userId }, relations: ['role', 'company'] });
    if (!user) throw new NotFoundError('User');
    return { ...toPublicUser(user, await driverIdFor(user.id)), company: user.company ? { id: user.company.id, name: user.company.name, code: user.company.code } : null };
  },

  async updateProfile(ctx: Ctx, input: z.infer<typeof profileSchema>) {
    const repo = AppDataSource.getRepository(User);
    const user = await repo.findOneOrFail({ where: { id: ctx.userId } });
    const before = { ...user };
    if (input.name !== undefined) user.name = input.name;
    if (input.phone !== undefined) user.phone = input.phone ?? null;
    await repo.save(user);
    await auditService.log(ctx, 'update', 'User', user.id, before, user);
    return this.me(ctx);
  },

  async changePassword(ctx: Ctx, input: z.infer<typeof changePasswordSchema>) {
    const repo = AppDataSource.getRepository(User);
    const user = await repo.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: ctx.userId }).getOne();
    if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) throw new BadRequestError('Current password is wrong');
    await repo.update(user.id, { passwordHash: await hashPassword(input.newPassword) });
    await auditService.log(ctx, 'change_password', 'User', user.id);
  },
};
