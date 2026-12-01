import cron from 'node-cron';
import { env } from '../config/env';
import { alertService } from '../../application/services/insights.service';

/** Every morning: licence / insurance / registration expiry and service-due notifications. */
export function startAlertJob() {
  if (!cron.validate(env.alertCron)) {
    console.warn(`[cron] invalid ALERT_CRON "${env.alertCron}", alerts job not started`);
    return;
  }
  cron.schedule(env.alertCron, async () => {
    try {
      const result = await alertService.runDaily();
      console.log(`[cron] alerts: ${result.created} notifications for ${result.companies} companies`);
    } catch (err) {
      console.error('[cron] alert job failed', err);
    }
  }, { timezone: 'Asia/Karachi' });
  console.log(`[cron] alert job scheduled (${env.alertCron}, Asia/Karachi)`);
}
