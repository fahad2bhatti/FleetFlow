import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel, numeric } from './Base';
import { Vehicle } from './Vehicle';
import { Supplier } from './Supplier';
import { User } from './User';
import { MaintenanceStatus, MaintenanceType, Priority } from '../enums';

/** Repair requests, scheduled services and completed maintenance records. */
@Entity('maintenance')
@Index('IDX_maintenance_company', ['companyId'])
@Index('IDX_maintenance_status', ['status'])
@Index('IDX_maintenance_vehicle', ['vehicleId'])
export class Maintenance extends CompanyScopedModel {
  @Column({ type: 'int' })
  vehicleId: number;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Vehicle;

  @Column({ type: 'enum', enum: MaintenanceType })
  type: MaintenanceType;

  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'enum', enum: MaintenanceStatus, default: MaintenanceStatus.REQUESTED })
  status: MaintenanceStatus;

  @Column({ type: 'enum', enum: Priority, default: Priority.MEDIUM })
  priority: Priority;

  @Column({ type: 'int', nullable: true })
  requestedById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requestedById' })
  requestedBy: User | null;

  @Column({ type: 'int', nullable: true })
  assignedToId: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedToId' })
  assignedTo: User | null;

  @Column({ type: 'int', nullable: true })
  supplierId: number | null;

  @ManyToOne(() => Supplier, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'supplierId' })
  supplier: Supplier | null;

  @Column({ type: 'date', nullable: true })
  scheduledDate: string | null;

  @Column({ type: 'date', nullable: true })
  completedDate: string | null;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numeric })
  cost: number;

  @Column({ type: 'int', nullable: true })
  odometerKm: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;
}
