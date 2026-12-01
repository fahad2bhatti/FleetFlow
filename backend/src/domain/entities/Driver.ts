import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { User } from './User';
import { Vehicle } from './Vehicle';
import { DriverStatus } from '../enums';

@Entity('drivers')
@Index('UQ_drivers_company_license', ['companyId', 'licenseNumber'], { unique: true })
@Index('IDX_drivers_company', ['companyId'])
@Index('IDX_drivers_status', ['status'])
export class Driver extends CompanyScopedModel {
  /** The login account of this driver. */
  @Index('UQ_drivers_user', { unique: true })
  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @OneToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @Column({ type: 'varchar', length: 120 })
  fullName: string;

  @Column({ type: 'varchar', length: 30 })
  phone: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cnic: string | null;

  @Column({ type: 'varchar', length: 40 })
  licenseNumber: string;

  @Column({ type: 'date' })
  licenseExpiry: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'enum', enum: DriverStatus, default: DriverStatus.AVAILABLE })
  status: DriverStatus;

  @Column({ type: 'int', nullable: true })
  assignedVehicleId: number | null;

  @ManyToOne(() => Vehicle, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedVehicleId' })
  assignedVehicle: Vehicle | null;

  @Column({ type: 'date', nullable: true })
  joinedAt: string | null;
}
