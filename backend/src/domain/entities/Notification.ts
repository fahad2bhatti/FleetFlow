import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { User } from './User';
import { NotificationType } from '../enums';

@Entity('notifications')
@Index('IDX_notifications_user_read', ['userId', 'isRead'])
@Index('UQ_notifications_user_dedupe', ['userId', 'dedupeKey'], { unique: true })
export class Notification extends CompanyScopedModel {
  @Column({ type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'enum', enum: NotificationType, default: NotificationType.SYSTEM })
  type: NotificationType;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'varchar', length: 500 })
  message: string;

  /** Frontend path to open, e.g. /trips/12 */
  @Column({ type: 'varchar', length: 200, nullable: true })
  link: string | null;

  @Column({ type: 'boolean', default: false })
  isRead: boolean;

  /** Stops the daily job from sending the same alert twice. */
  @Column({ type: 'varchar', length: 150, nullable: true })
  dedupeKey: string | null;
}
