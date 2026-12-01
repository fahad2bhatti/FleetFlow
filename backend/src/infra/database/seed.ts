import 'reflect-metadata';
import { AppDataSource } from './data-source';
import { hashPassword } from '../security/password';
import { DEMO_PASSWORD, runSeed } from './seedData';
import { alertService } from '../../application/services/insights.service';

/**
 * npm run seed
 * WARNING: empties every table first, then loads the demo company.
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
  console.table([
    ['Super Admin', 'superadmin@fleetflow.pk'],
    ['Fleet Manager', 'manager@fleetflow.pk'],
    ['Dispatcher', 'dispatcher@fleetflow.pk'],
    ['Driver', 'driver@fleetflow.pk'],
    ['Maintenance Staff', 'maintenance@fleetflow.pk'],
    ['Accountant', 'accountant@fleetflow.pk'],
  ].map(([role, email]) => ({ role, email, password: DEMO_PASSWORD })));
  await AppDataSource.destroy();
}

main().catch(async (err) => {
  console.error('[seed] failed', err);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
