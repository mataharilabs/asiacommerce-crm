import { NextRequest, NextResponse } from 'next/server';
import { lt, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { webhookLogs } from '@/db/schema';
import { env } from '@/env';

// Idempotent DDL for the Fase 1b AI tables. Applied here (not drizzle-kit push)
// because the dev machine has no egress to Neon; the Vercel runtime does. Safe to
// re-run — every statement is IF NOT EXISTS.
const AI_MIGRATION = [
  'CREATE EXTENSION IF NOT EXISTS vector',
  `CREATE TABLE IF NOT EXISTS ai_agents (
     id char(26) PRIMARY KEY, team_id char(26) NOT NULL UNIQUE, name varchar(255) NOT NULL,
     persona text, chat_provider varchar(50), chat_model varchar(255),
     mode varchar(20) NOT NULL DEFAULT 'draft', created_at timestamp, updated_at timestamp)`,
  `CREATE TABLE IF NOT EXISTS ai_knowledge (
     id char(26) PRIMARY KEY, team_id char(26) NOT NULL, title varchar(255) NOT NULL,
     content text NOT NULL, created_at timestamp, updated_at timestamp)`,
  `CREATE TABLE IF NOT EXISTS ai_knowledge_chunks (
     id char(26) PRIMARY KEY, knowledge_id char(26) NOT NULL, team_id char(26) NOT NULL,
     content text NOT NULL, embedding vector(1536), created_at timestamp)`,
  `ALTER TABLE ai_agents ADD COLUMN IF NOT EXISTS auto_run boolean NOT NULL DEFAULT false`,
  `CREATE TABLE IF NOT EXISTS ai_drafts (
     id char(26) PRIMARY KEY, conversation_id char(26) NOT NULL, team_id char(26) NOT NULL,
     body text NOT NULL, source varchar(20) NOT NULL DEFAULT 'auto',
     status varchar(20) NOT NULL DEFAULT 'pending', created_at timestamp, updated_at timestamp)`,
];

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** AC #4 — Vercel Cron sends the secret as a Bearer token or x-cron-secret. */
function authorized(req: NextRequest): boolean {
  const secret = env.cronSecret;
  if (req.headers.get('authorization') === `Bearer ${secret}`) return true;
  if (req.headers.get('x-cron-secret') === secret) return true;
  return false;
}

async function handle(req: NextRequest, ctx: { params: Promise<{ task: string }> }) {
  if (!authorized(req)) {
    return NextResponse.json({ status: 'unauthorized' }, { status: 401 });
  }

  const { task } = await ctx.params;
  const db = getDb();
  const now = new Date();

  switch (task) {
    case 'ping':
      await db.insert(webhookLogs).values({
        id: ulid(),
        source: 'cron:ping',
        processedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      return NextResponse.json({ status: 'pong', time: now.toISOString() });

    case 'migrate-ai': {
      for (const stmt of AI_MIGRATION) await db.execute(sql.raw(stmt));
      const result = await db.execute(
        sql`select table_name from information_schema.tables where table_name in ('ai_agents','ai_knowledge','ai_knowledge_chunks') order by table_name`,
      );
      // neon-http returns rows[]; node-postgres returns { rows }.
      const list = (Array.isArray(result) ? result : (result as { rows?: unknown[] }).rows ?? []) as Array<{ table_name: string }>;
      return NextResponse.json({ status: 'ok', task, tables: list.map((r) => r.table_name) });
    }

    case 'cleanup-webhook-logs': {
      const cutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      await db.delete(webhookLogs).where(lt(webhookLogs.createdAt, cutoff));
      return NextResponse.json({ status: 'ok', task });
    }

    default:
      return NextResponse.json({ status: 'not_found' }, { status: 404 });
  }
}

export const GET = handle;
export const POST = handle;
