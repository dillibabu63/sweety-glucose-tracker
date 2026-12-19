import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load server/.env if present, then fall back to root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgres://sweety:sweety_password@localhost:5432/sweety_db',
  dbSsl: process.env.DB_SSL === 'true',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  appTimezone: process.env.APP_TIMEZONE || undefined,
  redisUrl: process.env.REDIS_URL || '',
  reportCacheTtlSeconds: Number(process.env.REPORT_CACHE_TTL_SECONDS) || 300,
  reminderCron: process.env.REMINDER_CRON || '0 20 * * *',
};
