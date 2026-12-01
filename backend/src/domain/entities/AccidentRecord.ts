import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel, numeric } from './Base';
import { Driver } from './Driver';
import { Vehicle } from './Vehicle';
import { Trip } from './Trip';
import { AccidentSeverity } from '../enums';

@Entity('accident_records')
@Index('IDX_accidents_company', ['companyId'])
@Index('IDX_accidents_driver', ['driverId'])
export class AccidentRecord extends CompanyScopedModel {
  @Column({ type: 'int' })
  driverId: number;

  @ManyToOne(() => Driver, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'driverId' })
  driver: Driver;

  @Column({ type: 'int' })
  vehicleId: number;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Vehicle;

  @Column({ type: 'int', nullable: true })
  tripId: number | null;

  @ManyToOne(() => Trip, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip | null;

  @Column({ type: 'date' })
  occurredAt: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  location: string | null;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'enum', enum: AccidentSeverity, default: AccidentSeverity.MINOR })
  severity: AccidentSeverity;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numeric })
  damageCost: number;
}
