import 'reflect-metadata';
import request from 'supertest';
import { AppDataSource } from '../src/infra/database/data-source';
import { createApp } from '../src/app';
import { runSeed, DEMO_PASSWORD } from '../src/infra/database/seedData';
import { hashPassword } from '../src/infra/security/password';

export const app = createApp();

/** Fresh schema + demo data before each test file. */
export async function resetDb() {
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  await AppDataSource.dropDatabase();
  await AppDataSource.runMigrations();
  await runSeed((sql, params) => AppDataSource.query(sql, params as unknown[]), hashPassword);
}

export async function closeDb() {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
}

/** Logs in and returns the JWT. */
export async function tokenFor(email: string, password = DEMO_PASSWORD): Promise<string> {
  const res = await request(app).post('/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.token;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export const EMAIL = {
  admin: 'superadmin@fleetflow.pk',
  manager: 'manager@fleetflow.pk',
  dispatcher: 'dispatcher@fleetflow.pk',
  driver: 'driver@fleetflow.pk',
  maintenance: 'maintenance@fleetflow.pk',
  accountant: 'accountant@fleetflow.pk',
  otherCompany: 'other@democargo.pk',
};
