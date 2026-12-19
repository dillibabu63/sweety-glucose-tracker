import pg from 'pg';
import { env } from '../config/env.js';

const { Pool, types } = pg;

// Return PostgreSQL DATE (OID 1082) columns as plain 'YYYY-MM-DD' strings
// so JavaScript never shifts them across timezones.
types.setTypeParser(1082, (value) => value);

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
});

export async function query(text, params) {
  return pool.query(text, params);
}
