import 'server-only';

import { neon } from '@neondatabase/serverless';
import { drizzle as drizzleHttp, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '@/env';
import * as schema from './schema';

/**
 * Dual driver, chosen by the connection string:
 *  - Neon (production/preview on Vercel) → the serverless HTTP driver.
 *  - Any other Postgres (local dev, CI service container) → node-postgres.
 * Both expose the same Drizzle query API, so the rest of the app is agnostic.
 *
 * Lazy singleton: the URL is only read on first use, so `next build` without DB
 * secrets does not fail.
 */
export type Db = NeonHttpDatabase<typeof schema>;

let instance: Db | null = null;

export function getDb(): Db {
  if (!instance) {
    const url = env.dbUrl;
    if (/neon\.tech/i.test(url)) {
      instance = drizzleHttp(neon(url), { schema });
    } else {
      const pool = new pg.Pool({
        connectionString: url,
        ssl: /sslmode=(require|verify)/.test(url) ? { rejectUnauthorized: false } : undefined,
      });
      instance = drizzlePg(pool, { schema }) as unknown as Db;
    }
  }
  return instance;
}

export { schema };
