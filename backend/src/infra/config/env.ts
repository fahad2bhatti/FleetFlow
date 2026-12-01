import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') throw new Error(`Missing environment variable ${name}`);
  return value;
}

const isTest = process.env.NODE_ENV === 'test';

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isTest,
  port: Number(process.env.PORT ?? 5000),
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  databaseUrl: isTest
    ? required('DATABASE_URL_TEST', 'postgres://fleetflow:fleetflow@localhost:5432/fleetflow_test')
    : required('DATABASE_URL', 'postgres://fleetflow:fleetflow@localhost:5432/fleetflow'),
  dbSsl: process.env.DB_SSL === 'true',
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  defaultCompanyCode: process.env.DEFAULT_COMPANY_CODE ?? 'FSD-LOGISTICS',
  alertCron: process.env.ALERT_CRON ?? '0 7 * * *',
  alertDaysAhead: Number(process.env.ALERT_DAYS_AHEAD ?? 30),
};
