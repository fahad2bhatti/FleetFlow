import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel, numeric } from './Base';
import { Vehicle } from './Vehicle';
import { Trip } from './Trip';
import { Supplier } from './Supplier';
import { User } from './User';

@Entity('fuel_logs')
@Index('IDX_fuel_logs_company', ['companyId'])
@Index('IDX_fuel_logs_vehicle', ['vehicleId'])
@Index('IDX_fuel_logs_date', ['filledAt'])
export class FuelLog extends CompanyScopedModel {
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

  @Column({ type: 'int', nullable: true })
  supplierId: number | null;

  @ManyToOne(() => Supplier, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'supplierId' })
  supplier: Supplier | null;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric })
  litres: number;

  @Column({ type: 'numeric', precision: 10, scale: 2, transformer: numeric })
  pricePerLitre: number;

  /** litres x pricePerLitre, calculated by the server. */
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numeric })
  totalCost: number;

  @Column({ type: 'int' })
  odometerKm: number;

  @Column({ type: 'date' })
  filledAt: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes: string | null;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User | null;
}
