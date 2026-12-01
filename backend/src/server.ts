import 'reflect-metadata';
import { AppDataSource } from './infra/database/data-source';
import { createApp } from './app';
import { env } from './infra/config/env';
import { startAlertJob } from './infra/jobs/alerts.job';

async function main() {
  await AppDataSource.initialize();
  console.log('[db] connected');

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[api] FleetFlow API on http://localhost:${env.port}  (docs: /docs)`);
  });

  startAlertJob();
}

main().catch((err) => {
  console.error('[startup] failed', err);
  process.exit(1);
});
