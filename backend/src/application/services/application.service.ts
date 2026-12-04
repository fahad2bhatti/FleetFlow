import { z } from 'zod';
import { AppDataSource } from '../../infra/database/data-source';
import { Driver, Role, RoleApplication, User } from '../../domain/entities';
import { ApplicationStatus, NotificationType, RoleName } from '../../domain/enums';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../domain/errors';
import { applicationDecisionSchema, applicationSchema } from '../dtos/schemas';
import { Ctx } from '../common/context';
import { ListQuery, pageMeta } from '../common/listQuery';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';

const repo = () => AppDataSource.getRepository(RoleApplication);
const clean = (v?: string | null) => (v && v.trim() ? v.trim() : null);

/** Returns the role row, creating it if the database was made before this feature existed. */
export async function ensureRole(name: RoleName): Promise<Role> {
  const roles = AppDataSource.getRepository(Role);
  const found = await roles.findOne({ where: { name } });
  if (found) return found;
  const description = name === RoleName.APPLICANT ? 'New account waiting for an admin to approve a role' : null;
  return roles.save(roles.create({ name, description }));
}

const toDto = (a: RoleApplication, user?: User | null) => ({
  id: a.id,
  userId: a.userId,
  applicantName: user?.name ?? a.user?.name ?? null,
  applicantEmail: user?.email ?? a.user?.email ?? null,
  requestedRole: a.requestedRole,
  phone: a.phone,
  cnic: a.cnic,
  licenseNumber: a.licenseNumber,
  licenseExpiry: a.licenseExpiry,
  message: a.message,
  status: a.status,
  grantedRole: a.grantedRole,
  decisionNote: a.decisionNote,
  decidedAt: a.decidedAt,
  createdAt: a.createdAt,
});

export const applicationService = {
  /** Applicant sends a request. Only one pending request at a time. */
  async apply(ctx: Ctx, input: z.infer<typeof applicationSchema>) {
    if (await repo().findOne({ where: { userId: ctx.userId, status: ApplicationStatus.PENDING } })) {
      throw new ConflictError('You already have a pending application. Wait for the admin to decide.');
    }
    const user = await AppDataSource.getRepository(User).findOne({ where: { id: ctx.userId } });
    if (!user) throw new NotFoundError('User');

    const app = await repo().save(
      repo().create({
        companyId: ctx.companyId,
        userId: ctx.userId,
        requestedRole: input.requestedRole,
        phone: clean(input.phone) ?? user.phone,
        cnic: clean(input.cnic),
        licenseNumber: clean(input.licenseNumber),
        licenseExpiry: input.licenseExpiry ?? null,
        message: clean(input.message),
      }),
    );
    await auditService.log(ctx, 'apply', 'RoleApplication', app.id, null, app);
    await notificationService.notifyRoles(ctx.companyId, [RoleName.SUPER_ADMIN], {
      type: NotificationType.ROLE_APPLICATION,
      title: 'New role application',
      message: `${user.name} applied as ${input.requestedRole.replace(/_/g, ' ')}.`,
      link: '/applications',
    });
    return toDto(app, user);
  },

  /** The applicant's own applications (newest first). */
  async mine(ctx: Ctx) {
    const rows = await repo().find({ where: { userId: ctx.userId }, order: { createdAt: 'DESC' } });
    return rows.map((a) => toDto(a));
  },

  /** Super Admin: all applications of the company, pending first. */
  async list(ctx: Ctx, q: ListQuery) {
    const qb = repo()
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.user', 'user')
      .where('a.companyId = :c', { c: ctx.companyId });
    if (q.status) qb.andWhere('a.status = :s', { s: q.status });
    // enum order is pending, approved, rejected, so pending requests come first
    qb.orderBy('a.status', 'ASC')
      .addOrderBy('a.createdAt', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit);
    const [rows, total] = await qb.getManyAndCount();
    const pending = await repo().count({ where: { companyId: ctx.companyId, status: ApplicationStatus.PENDING } });
    return { data: rows.map((a) => toDto(a)), meta: { ...pageMeta(q.page, q.limit, total), pending } };
  },

  /** Super Admin approves (with the role he chooses) or rejects. */
  async decide(ctx: Ctx, id: number, input: z.infer<typeof applicationDecisionSchema>) {
    const app = await repo().findOne({ where: { id, companyId: ctx.companyId }, relations: ['user'] });
    if (!app) throw new NotFoundError('Application');
    if (app.status !== ApplicationStatus.PENDING) throw new BusinessRuleError('This application was already decided');

    const before = { status: app.status };
    app.decidedById = ctx.userId;
    app.decidedAt = new Date();
    app.decisionNote = clean(input.note);

    if (input.decision === 'reject') {
      app.status = ApplicationStatus.REJECTED;
      await repo().save(app);
      await auditService.log(ctx, 'reject', 'RoleApplication', id, before, { status: app.status });
      await notificationService.notifyUser(app.companyId, app.userId, {
        type: NotificationType.ROLE_APPLICATION,
        title: 'Application rejected',
        message: app.decisionNote ? `Your application was rejected: ${app.decisionNote}` : 'Your application was rejected. You can apply again for another post.',
        link: '/apply',
      });
      return toDto(app);
    }

    // ---- approve ----
    const granted = (input.role ?? app.requestedRole) as RoleName;
    const role = await ensureRole(granted);
    const licenseNumber = clean(input.licenseNumber) ?? app.licenseNumber;
    const licenseExpiry = input.licenseExpiry ?? app.licenseExpiry;
    if (granted === RoleName.DRIVER && (!licenseNumber || !licenseExpiry)) {
      throw new BusinessRuleError('A driver needs a licence number and expiry date. The applicant did not give them, so enter them in the approval form.');
    }

    await AppDataSource.transaction(async (m) => {
      const user = await m.findOne(User, { where: { id: app.userId } });
      if (!user) throw new NotFoundError('User');
      // update() on purpose: save() would keep the old eager `role` object and undo the change
      await m.update(User, user.id, { roleId: role.id });

      if (granted === RoleName.DRIVER) {
        const existing = await m.findOne(Driver, { where: { userId: user.id } });
        if (!existing) {
          if (await m.findOne(Driver, { where: { companyId: app.companyId, licenseNumber: licenseNumber! } })) {
            throw new ConflictError('Another driver already has this licence number');
          }
          await m.save(
            m.create(Driver, {
              companyId: app.companyId,
              userId: user.id,
              fullName: user.name,
              phone: app.phone ?? user.phone ?? '-',
              cnic: app.cnic,
              licenseNumber: licenseNumber!,
              licenseExpiry: licenseExpiry!,
              joinedAt: new Date().toISOString().slice(0, 10),
            }),
          );
        }
      }
      app.status = ApplicationStatus.APPROVED;
      app.grantedRole = granted;
      await m.save(app);
    });

    await auditService.log(ctx, 'approve', 'RoleApplication', id, before, { status: app.status, grantedRole: granted });
    await notificationService.notifyUser(app.companyId, app.userId, {
      type: NotificationType.ROLE_APPLICATION,
      title: 'Application approved',
      message: `You are now ${granted.replace(/_/g, ' ')}. Log out and log in again if your menu does not change.`,
      link: '/dashboard',
    });
    return toDto(app);
  },
};
