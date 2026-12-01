import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { Trip } from './Trip';
import { DeliveryStatus } from '../enums';

/** One drop-off point of a trip (a trip can have one or many). */
@Entity('deliveries')
@Index('IDX_deliveries_company', ['companyId'])
@Index('IDX_deliveries_trip', ['tripId'])
export class Delivery extends CompanyScopedModel {
  @Column({ type: 'int' })
  tripId: number;

  @ManyToOne(() => Trip, (t) => t.deliveries, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip;

  @Column({ type: 'varchar', length: 120 })
  customerName: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  customerPhone: string | null;

  @Column({ type: 'varchar', length: 255 })
  address: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cargoDescription: string | null;

  @Column({ type: 'int', default: 0 })
  weightKg: number;

  @Column({ type: 'enum', enum: DeliveryStatus, default: DeliveryStatus.PENDING })
  status: DeliveryStatus;

  @Column({ type: 'varchar', length: 120, nullable: true })
  receivedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'text', nullable: true })
  proofNotes: string | null;
}
