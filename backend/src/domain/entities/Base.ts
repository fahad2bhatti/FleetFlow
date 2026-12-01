import { Column, CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn, ValueTransformer } from 'typeorm';

/** PostgreSQL returns NUMERIC columns as strings; this turns them into numbers. */
export const numeric: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? null : Number(value)),
};

/** id + timestamps shared by every table. */
export abstract class BaseModel {
  @PrimaryGeneratedColumn()
  id: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Every business table belongs to one company (multi-company ready). */
export abstract class CompanyScopedModel extends BaseModel {
  @Column({ type: 'int' })
  companyId: number;
}
