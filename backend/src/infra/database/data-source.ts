import 'reflect-metadata';
import path from 'path';
import { DataSource } from 'typeorm';
import { env } from '../config/env';
import { ENTITIES } from '../../domain/entities';

/**
 * Single TypeORM connection used by the app, the CLI (migrations) and the seed script.
 * synchronize is OFF: the schema only changes through migrations.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: env.databaseUrl,
  ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  entities: ENTITIES,
  migrations: [path.join(__dirname, 'migrations', '*.{ts,js}')],
  synchronize: false,
  logging: false,
  // Serverless (Vercel) opens many small instances, so keep each pool small
  extra: { max: process.env.VERCEL ? 3 : 10 },
});
