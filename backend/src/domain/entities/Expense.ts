import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { CompanyScopedModel, numeric } from './Base';
import { Trip } from './Trip';
import { Vehicle } from './Vehicle';
import { User } from './User';
import { ExpenseStatus, ExpenseType } from '../enums';

@Entity('expenses')
@Index('IDX_expenses_company', ['companyId'])
@Index('IDX_expenses_status', ['status'])
@Index('IDX_expenses_trip', ['tripId'])
@Index('IDX_expenses_date', ['expenseDate'])
export class Expense extends CompanyScopedModel {
  @Column({ type: 'int', nullable: true })
  tripId: number | null;

  @ManyToOne(() => Trip, (t) => t.expenses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tripId' })
  trip: Trip | null;

  @Column({ type: 'int', nullable: true })
  vehicleId: number | null;

  @ManyToOne(() => Vehicle, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle: Vehicle | null;

  @Column({ type: 'enum', enum: ExpenseType })
  type: ExpenseType;

  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: numeric })
  amount: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  receiptNote: string | null;

  @Column({ type: 'date' })
  expenseDate: string;

  @Column({ type: 'enum', enum: ExpenseStatus, default: ExpenseStatus.PENDING })
  status: ExpenseStatus;

  @Column({ type: 'int' })
  submittedById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'submittedById' })
  submittedBy: User;

  @Column({ type: 'int', nullable: true })
  reviewedById: number | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  rejectionReason: string | null;
}
