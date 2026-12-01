import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { hashPassword } from '../security/password';
import { passwordFor, runSeed } from './seedData';
import { ROLE_LABEL, TEAM_ACCOUNTS } from './teamAccounts';
import { alertService } from '../../application/services/insights.service';

/**
 * npm run seed
 * WARNING: empties every table first, then loads the demo company.
 * The six role logins are our team members (see teamAccounts.ts).
 */
async function main() {
  await AppDataSource.initialize();
  const pending = await AppDataSource.showMigrations();
  if (pending) {
    console.log('[seed] running pending migrations first…');
    await AppDataSource.runMigrations();
  }

  const counts = await runSeed((sql, params) => AppDataSource.query(sql, params as unknown[]), hashPassword);
  const alerts = await alertService.runDaily(); // expiry + service-due notifications

  console.log('[seed] done', { ...counts, alertNotifications: alerts.created });
  console.table(TEAM_ACCOUNTS.map((a) => ({ name: a.name, role: ROLE_LABEL[a.role], email: a.email, password: passwordFor(a.email) })));
  console.log('Other drivers: asif@ / naveed@ / kamran@ / shahid@ / zahid@fleetflow.pk (password: name + 123)');
  await AppDataSource.destroy();
}

main().catch(async (err) => {
  console.error('[seed] failed', err);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
