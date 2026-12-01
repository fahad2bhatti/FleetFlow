import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { VehicleType } from './VehicleType';
import { VehicleStatus } from '../enums';

@Entity('vehicles')
@Index('UQ_vehicles_company_reg', ['companyId', 'registrationNumber'], { unique: true })
@Index('IDX_vehicles_company', ['companyId'])
@Index('IDX_vehicles_status', ['status'])
export class Vehicle extends CompanyScopedModel {
  @Column({ type: 'varchar', length: 30 })
  registrationNumber: string;

  @Column({ type: 'varchar', length: 60 })
  brand: string;

  @Column({ type: 'varchar', length: 60 })
  model: string;

  @Column({ type: 'int', nullable: true })
  year: number | null;

  @Column({ type: 'int' })
  vehicleTypeId: number;

  @ManyToOne(() => VehicleType, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'vehicleTypeId' })
  vehicleType: VehicleType;

  @Column({ type: 'date', nullable: true })
  purchaseDate: string | null;

  @Column({ type: 'enum', enum: VehicleStatus, default: VehicleStatus.AVAILABLE })
  status: VehicleStatus;

  @Column({ type: 'date', nullable: true })
  insuranceExpiry: string | null;

  @Column({ type: 'date', nullable: true })
  registrationExpiry: string | null;

  @Column({ type: 'int', default: 0 })
  odometerKm: number;

  // Service schedule: whichever comes first (km interval or day interval)
  @Column({ type: 'int', default: 10000 })
  serviceIntervalKm: number;

  @Column({ type: 'int', default: 180 })
  serviceIntervalDays: number;

  @Column({ type: 'date', nullable: true })
  lastServiceDate: string | null;

  @Column({ type: 'int', default: 0 })
  lastServiceOdometerKm: number;

  @Column({ type: 'text', nullable: true })
  notes: string | null;
}
