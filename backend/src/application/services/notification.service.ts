import { In } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { Notification, User } from '../../domain/entities';
import { NotificationType, RoleName } from '../../domain/enums';
import { NotFoundError } from '../../domain/errors';
import { Ctx } from '../common/context';
import { ListQuery, Paginated, pageMeta } from '../common/listQuery';

interface NewNotification {
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  dedupeKey?: string | null;
}

const repo = () => AppDataSource.getRepository(Notification);

export const notificationService = {
  /** Sends one notification to one user. With a dedupeKey, the same alert is never stored twice. */
  async notifyUser(companyId: number, userId: number, n: NewNotification): Promise<boolean> {
    const result = await repo()
      .createQueryBuilder()
      .insert()
      .into(Notification)
      .values({ companyId, userId, type: n.type, title: n.title, message: n.message, link: n.link ?? null, dedupeKey: n.dedupeKey ?? null })
      .orIgnore() // ON CONFLICT DO NOTHING (unique userId + dedupeKey)
      .execute();
    return (result.identifiers?.length ?? 0) > 0 && !!result.identifiers[0];
  },

  /** Sends the same notification to every active user with one of the given roles. */
  async notifyRoles(companyId: number, roles: RoleName[], n: NewNotification): Promise<number> {
    const users = await AppDataSource.getRepository(User).find({
      where: { companyId, isActive: true, role: { name: In(roles) } },
      relations: ['role'],
    });
    let sent = 0;
    for (const u of users) if (await this.notifyUser(companyId, u.id, n)) sent++;
    return sent;
  },

  async list(ctx: Ctx, q: ListQuery): Promise<Paginated<Notification> & { unread: number }> {
    const qb = repo().createQueryBuilder('n').where('n.userId = :uid', { uid: ctx.userId });
    if (q.isRead === 'true' || q.isRead === 'false') qb.andWhere('n.isRead = :r', { r: q.isRead === 'true' });
    if (q.type) qb.andWhere('n.type = :t', { t: q.type });
    qb.orderBy('n.createdAt', 'DESC').skip((q.page - 1) * q.limit).take(q.limit);
    const [data, total] = await qb.getManyAndCount();
    const unread = await this.unreadCount(ctx);
    return { data, meta: pageMeta(q.page, q.limit, total), unread };
  },

  unreadCount(ctx: Ctx) {
    return repo().count({ where: { userId: ctx.userId, isRead: false } });
  },

  async markRead(ctx: Ctx, id: number) {
    const n = await repo().findOne({ where: { id, userId: ctx.userId } });
    if (!n) throw new NotFoundError('Notification');
    n.isRead = true;
    return repo().save(n);
  },

  async markAllRead(ctx: Ctx) {
    await repo().update({ userId: ctx.userId, isRead: false }, { isRead: true });
  },

  async remove(ctx: Ctx, id: number) {
    const res = await repo().delete({ id, userId: ctx.userId });
    if (!res.affected) throw new NotFoundError('Notification');
  },
};
