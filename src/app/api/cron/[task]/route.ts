import { NextRequest, NextResponse } from 'next/server';
import { lt, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { webhookLogs } from '@/db/schema';
import { env } from '@/env';

// Fresh-table DDL matching the Drizzle schema, applied from the Vercel runtime
// (the dev machine has no egress to Neon). The original Neon DB was created by
// the Fase 0 Laravel migrations, so some AI tables may pre-exist with different
// columns; the reconciler below recreates them ONLY when empty + mismatched.
const AI_CREATE: Record<string, string> = {
  ai_agents: `CREATE TABLE ai_agents (
     id char(26) PRIMARY KEY, team_id char(26) NOT NULL UNIQUE, name varchar(255) NOT NULL,
     persona text, chat_provider varchar(50), chat_model varchar(255),
     mode varchar(20) NOT NULL DEFAULT 'draft', auto_run boolean NOT NULL DEFAULT false,
     created_at timestamp, updated_at timestamp)`,
  ai_knowledge: `CREATE TABLE ai_knowledge (
     id char(26) PRIMARY KEY, team_id char(26) NOT NULL, title varchar(255) NOT NULL,
     content text NOT NULL, created_at timestamp, updated_at timestamp)`,
  ai_knowledge_chunks: `CREATE TABLE ai_knowledge_chunks (
     id char(26) PRIMARY KEY, knowledge_id char(26) NOT NULL, team_id char(26) NOT NULL,
     content text NOT NULL, embedding vector(1536), created_at timestamp)`,
  ai_drafts: `CREATE TABLE ai_drafts (
     id char(26) PRIMARY KEY, conversation_id char(26) NOT NULL, team_id char(26) NOT NULL,
     body text NOT NULL, source varchar(20) NOT NULL DEFAULT 'auto',
     status varchar(20) NOT NULL DEFAULT 'pending', created_at timestamp, updated_at timestamp)`,
};

const AI_EXPECTED: Record<string, string[]> = {
  ai_agents: ['id', 'team_id', 'name', 'persona', 'chat_provider', 'chat_model', 'mode', 'auto_run', 'created_at', 'updated_at'],
  ai_knowledge: ['id', 'team_id', 'title', 'content', 'created_at', 'updated_at'],
  ai_knowledge_chunks: ['id', 'knowledge_id', 'team_id', 'content', 'embedding', 'created_at'],
  ai_drafts: ['id', 'conversation_id', 'team_id', 'body', 'source', 'status', 'created_at', 'updated_at'],
};

// neon-http returns rows[]; node-postgres returns { rows }.
function rowsOf(result: unknown): Record<string, unknown>[] {
  if (Array.isArray(result)) return result as Record<string, unknown>[];
  return ((result as { rows?: unknown[] }).rows ?? []) as Record<string, unknown>[];
}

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
      await db.execute(sql.raw('CREATE EXTENSION IF NOT EXISTS vector'));
      const report: Array<Record<string, unknown>> = [];
      for (const [t, createSql] of Object.entries(AI_CREATE)) {
        const exists =
          rowsOf(
            await db.execute(
              sql.raw(`select 1 as e from information_schema.tables where table_schema='public' and table_name='${t}'`),
            ),
          ).length > 0;

        let rowCount = 0;
        let cols: string[] = [];
        if (exists) {
          rowCount = Number(rowsOf(await db.execute(sql.raw(`select count(*)::int as n from "${t}"`)))[0]?.n ?? 0);
          cols = rowsOf(
            await db.execute(
              sql.raw(`select column_name from information_schema.columns where table_schema='public' and table_name='${t}'`),
            ),
          ).map((r) => String(r.column_name));
        }

        const missing = AI_EXPECTED[t].filter((c) => !cols.includes(c));
        let action: string;
        if (!exists) {
          await db.execute(sql.raw(createSql));
          action = 'created';
        } else if (missing.length === 0) {
          action = 'ok';
        } else if (rowCount === 0) {
          // Empty leftover (e.g. Fase 0 Laravel table) with wrong columns — rebuild.
          await db.execute(sql.raw(`DROP TABLE IF EXISTS "${t}" CASCADE`));
          await db.execute(sql.raw(createSql));
          action = 'recreated';
        } else {
          action = 'MISMATCH_KEPT'; // has data — never auto-drop; needs manual review
        }
        report.push({ table: t, existed: exists, rowCount, missing, action });
      }
      return NextResponse.json({ status: 'ok', task, report });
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
