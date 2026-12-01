import { Column, Entity, Index } from 'typeorm';
import { BaseModel } from './Base';
import { RoleName } from '../enums';

@Entity('roles')
export class Role extends BaseModel {
  @Index('UQ_roles_name', { unique: true })
  @Column({ type: 'enum', enum: RoleName })
  name: RoleName;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;
}
