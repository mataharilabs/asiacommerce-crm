import 'server-only';

import { ulid } from 'ulid';
import { getDb } from '@/db';
import { webhookLogs } from '@/db/schema';

/** Persist every webhook delivery (kept 14 days, cleaned by cron). */
export async function logWebhook(
  source: string,
  payload: unknown,
  error: string | null,
): Promise<void> {
  const now = new Date();
  await getDb().insert(webhookLogs).values({
    id: ulid(),
    source,
    payload: payload as object,
    processedAt: error ? null : now,
    error,
    createdAt: now,
    updatedAt: now,
  });
}
