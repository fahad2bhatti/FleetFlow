import { Column, Entity, Index } from 'typeorm';
import { BaseModel } from './Base';

@Entity('companies')
export class Company extends BaseModel {
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Index('UQ_companies_code', { unique: true })
  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 80, default: 'Faisalabad' })
  city: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
