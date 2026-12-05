/**
 * Idempotent seed (BRIEF Fase 0): 2 teams, 1 admin, 7 labels. Runs over the
 * DIRECT Neon connection. Safe to re-run — existing rows by natural key are
 * skipped.
 */
import { config } from 'dotenv';
config({ path: '.env.local' });

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { ulid } from 'ulid';
import { labels, teams, users } from '../src/db/schema';

const url = process.env.DB_URL_DIRECT ?? process.env.DB_URL;
if (!url) throw new Error('DB_URL_DIRECT or DB_URL must be set');

const pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
const db = drizzle(pool);

const LABELS: Array<[string, string]> = [
  ['Prospek', '#3b82f6'],
  ['Negosiasi', '#f59e0b'],
  ['Closing', '#10b981'],
  ['Pelanggan lama', '#6366f1'],
  ['Komplain', '#ef4444'],
  ['VIP', '#a855f7'],
  ['Reseller', '#14b8a6'],
];

async function ensureTeam(name: string): Promise<string> {
  const existing = (await db.select().from(teams).where(eq(teams.name, name)).limit(1))[0];
  if (existing) return existing.id;
  const id = ulid();
  const now = new Date();
  await db.insert(teams).values({ id, name, assignmentRule: 'round_robin', createdAt: now, updatedAt: now });
  return id;
}

async function main() {
  const salesId = await ensureTeam('Sales');
  await ensureTeam('CS');

  const admin = (await db.select().from(users).where(eq(users.email, 'admin@asiacommerce.net')).limit(1))[0];
  if (!admin) {
    const now = new Date();
    await db.insert(users).values({
      id: ulid(),
      name: 'Admin',
      email: 'admin@asiacommerce.net',
      password: await bcrypt.hash('password', 12),
      role: 'admin',
      teamId: salesId,
      isOnline: false,
      emailVerifiedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const [name, color] of LABELS) {
    const found = (await db.select().from(labels).where(eq(labels.name, name)).limit(1))[0];
    if (!found) {
      const now = new Date();
      await db.insert(labels).values({ id: ulid(), name, color, createdAt: now, updatedAt: now });
    }
  }

  const [t, u, l] = await Promise.all([
    db.select().from(teams),
    db.select().from(users),
    db.select().from(labels),
  ]);
  console.log(`Seed done: teams=${t.length} users=${u.length} labels=${l.length}`);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
