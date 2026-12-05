import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { teams, webhookLogs } from '@/db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** AC #1 — proves a Neon read AND write through the pooled connection. */
export async function GET() {
  try {
    const db = getDb();
    const now = new Date();
    const id = ulid();

    // write
    await db
      .insert(webhookLogs)
      .values({ id, source: 'health:ping', processedAt: now, createdAt: now, updatedAt: now });

    // read
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(teams);

    // cleanup so the probe does not accumulate rows
    await db.delete(webhookLogs).where(eq(webhookLogs.id, id));

    return NextResponse.json({ status: 'ok', teams: count, time: now.toISOString() });
  } catch (error) {
    return NextResponse.json(
      { status: 'error', message: error instanceof Error ? error.message : 'unknown' },
      { status: 500 },
    );
  }
}
