import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { User } from './User';
import { ApplicationStatus } from '../enums';

/**
 * A request from a self-registered account ("applicant") for a real role.
 * The Super Admin reads it, then approves (with the role he chooses) or rejects it.
 */
@Entity('role_applications')
@Index('IDX_role_applications_company_status', ['companyId', 'status'])
@Index('IDX_role_applications_user', ['userId'])
export class RoleApplication extends CompanyScopedModel {
  @Column({ type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  /** The post the person applied for (a RoleName value, never super_admin). */
  @Column({ type: 'varchar', length: 30 })
  requestedRole: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cnic: string | null;

  /** Only needed when applying as a driver. */
  @Column({ type: 'varchar', length: 40, nullable: true })
  licenseNumber: string | null;

  @Column({ type: 'date', nullable: true })
  licenseExpiry: string | null;

  /** Short note from the applicant (experience, why this post). */
  @Column({ type: 'varchar', length: 1000, nullable: true })
  message: string | null;

  @Column({ type: 'enum', enum: ApplicationStatus, default: ApplicationStatus.PENDING })
  status: ApplicationStatus;

  @Column({ type: 'int', nullable: true })
  decidedById: number | null;

  /** The role the admin finally gave (may differ from requestedRole). */
  @Column({ type: 'varchar', length: 30, nullable: true })
  grantedRole: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  decisionNote: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;
}
