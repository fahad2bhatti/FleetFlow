import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { CompanyScopedModel, numeric } from './Base';
import { Vehicle } from './Vehicle';
import { Driver } from './Driver';
import { VehicleType } from './VehicleType';
import { User } from './User';
import { Delivery } from './Delivery';
import { Expense } from './Expense';
import { TripStatus } from '../enums';

/** A delivery order / trip. The heart of the dispatch module. */
@Entity('trips')
@Index('UQ_trips_company_number', ['companyId', 'tripNumber'], { unique: true })
@Index('IDX_trips_company', ['companyId'])
@Index('IDX_trips_status', ['status'])
@Index('IDX_trips_scheduled', ['scheduledAt'])
@Index('IDX_trips_vehicle', ['vehicleId'])
@Index('IDX_trips_driver', ['driverId'])
export class Trip extends CompanyScopedModel {
  @Column({ type: 'varchar', length: 20 })
  tripNumber: string;

  @Column({ type: 'enum', enum: TripStatus, default: TripStatus.PENDING })
  status: TripStatus;

  @Column({ type: 'varchar', length: 150 })
  origin: string;

  @Column({ type: 'varchar', length: 150 })
  destination: string;

  // Optional manual coordinates for the OpenStreetMap route display
  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numeric })
  originLat: number | null;

  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numeric })
  originLng: number | null;

  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numeric })
  destinationLat: number | null;

  @Column({ type: 'numeric', precision: 9, scale: 6, nullable: true, transformer: numeric })
  destinationLng: number | null;

  /** Manual location typed by the driver (no live GPS in this version). */
  @Column({ type: 'varchar', length: 150, nullable: true })
  currentLocation: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cargoDescription: string | null;

  @Column({ type: 'int', default: 0 })
  cargoWeightKg: number;

  @Column({ type: 'int', nullable: true })
  requiredVehicleTypeId: number | null;

  @ManyToOne(() => VehicleType, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'requiredVehicleTypeId' })
  requiredVehicleType: VehicleType | null;

  @Column({ type: 'int', nullable: true })
  vehicleId: number | null;

  @ManyToOne(() => Vehicle, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Vehicle | null;

  @Column({ type: 'int', nullable: true })
  driverId: number | null;

  @ManyToOne(() => Driver, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'driverId' })
  driver: Driver | null;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdById' })
  createdBy: User | null;

  @Column({ type: 'timestamptz' })
  scheduledAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expectedDeliveryAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  assignedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  startedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0, transformer: numeric })
  distanceKm: number;

  /** Freight charge billed to the customer (PKR). */
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, transformer: numeric })
  revenue: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  delayReason: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cancelReason: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @OneToMany(() => Delivery, (d) => d.trip)
  deliveries: Delivery[];

  @OneToMany(() => Expense, (e) => e.trip)
  expenses: Expense[];
}
