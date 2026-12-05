import { NextRequest, NextResponse } from 'next/server';
import { lt } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { webhookLogs } from '@/db/schema';
import { env } from '@/env';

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
