import 'reflect-metadata';
import request from 'supertest';
import { AppDataSource } from '../src/infra/database/data-source';
import { createApp } from '../src/app';
import { runSeed, passwordFor } from '../src/infra/database/seedData';
import { TEAM_ACCOUNTS } from '../src/infra/database/teamAccounts';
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
export async function tokenFor(email: string, password = passwordFor(email)): Promise<string> {
  const res = await request(app).post('/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.token;
}

export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The team member who holds each role (see teamAccounts.ts). */
const emailOf = (role: string) => TEAM_ACCOUNTS.find((a) => a.role === role)!.email;

export const EMAIL = {
  admin: emailOf('super_admin'),
  manager: emailOf('fleet_manager'),
  dispatcher: emailOf('dispatcher'),
  driver: emailOf('driver'),
  maintenance: emailOf('maintenance_staff'),
  accountant: emailOf('accountant'),
  otherCompany: 'other@democargo.pk',
};
