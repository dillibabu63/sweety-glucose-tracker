import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load local override files first, then base .env files (dotenv never overwrites existing keys)
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const databaseUrl =
  process.env.DATABASE_URL || 'postgres://sweety:sweety_password@localhost:5432/sweety_db';
const needsSsl =
  process.env.DB_SSL === 'true' ||
  /sslmode=(require|verify-full|verify-ca)/i.test(databaseUrl) ||
  /\.neon\.tech\b/i.test(databaseUrl);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl,
  dbSsl: needsSsl,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  appTimezone: process.env.APP_TIMEZONE || undefined,
  redisUrl: process.env.REDIS_URL || '',
  reportCacheTtlSeconds: Number(process.env.REPORT_CACHE_TTL_SECONDS) || 300,
  reminderCron: process.env.REMINDER_CRON || '0 20 * * *',
};
