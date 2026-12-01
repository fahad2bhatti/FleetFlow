import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { hashPassword } from '../security/password';
import { env } from '../config/env';
import { upsertTeamAccounts } from './teamAccounts';

/**
 * npm run team:users
 * Adds (or updates) the login for every group member. Deletes nothing,
 * so it is safe to run on the live Neon database.
 */
async function main() {
  await AppDataSource.initialize();
  const accounts = await upsertTeamAccounts((sql, params) => AppDataSource.query(sql, params as unknown[]), hashPassword, env.defaultCompanyCode);
  console.log('[team] accounts ready');
  console.table(accounts);
  await AppDataSource.destroy();
}

main().catch(async (err) => {
  console.error('[team] failed', err);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
