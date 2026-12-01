import { Column, Entity, Index } from 'typeorm';
import { CompanyScopedModel } from './Base';

/** The course "Category" entity: Mazda, Shehzore, 10-wheeler, 22-wheeler trailer, etc. */
@Entity('vehicle_types')
@Index('UQ_vehicle_types_company_name', ['companyId', 'name'], { unique: true })
export class VehicleType extends CompanyScopedModel {
  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'int', default: 0 })
  capacityKg: number;
}
