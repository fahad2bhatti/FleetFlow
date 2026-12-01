import { Column, Entity, Index } from 'typeorm';
import { CompanyScopedModel } from './Base';
import { SupplierType } from '../enums';

/** Fuel stations, workshops and parts shops. */
@Entity('suppliers')
@Index('IDX_suppliers_company', ['companyId'])
export class Supplier extends CompanyScopedModel {
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'enum', enum: SupplierType, default: SupplierType.OTHER })
  type: SupplierType;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
