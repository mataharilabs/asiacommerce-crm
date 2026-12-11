import 'server-only';

import { and, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { processedJobs } from '@/db/schema';

export class JobError extends Error {}

export type JobResult = { status: 'completed' | 'skipped'; attempts: number };

/**
 * Idempotent job runner (AC #2). Keyed by (job, idempotencyKey): a duplicate
 * delivery of an already-completed job is skipped, never reprocessed. The
 * `sample` job deliberately fails on its first attempt and succeeds on retry to
 * prove QStash's automatic retry works end to end.
 */
export async function runJob(
  job: string,
  idempotencyKey: string,
  payload: unknown,
): Promise<JobResult> {
  const db = getDb();

  const existing = (
    await db
      .select()
      .from(processedJobs)
      .where(and(eq(processedJobs.job, job), eq(processedJobs.idempotencyKey, idempotencyKey)))
      .limit(1)
  )[0];

  if (existing?.status === 'completed') {
    return { status: 'skipped', attempts: existing.attempts };
  }

  const now = new Date();
  let attempts: number;
  let rowId: string;

  if (!existing) {
    rowId = ulid();
    attempts = 1;
    await db.insert(processedJobs).values({
      id: rowId,
      job,
      idempotencyKey,
      attempts,
      status: 'pending',
      payload: payload as object,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    rowId = existing.id;
    attempts = existing.attempts + 1;
    await db
      .update(processedJobs)
      .set({ attempts, updatedAt: now })
      .where(eq(processedJobs.id, rowId));
  }

  await dispatch(job, attempts, payload);

  await db
    .update(processedJobs)
    .set({ status: 'completed', completedAt: new Date(), updatedAt: new Date() })
    .where(eq(processedJobs.id, rowId));

  return { status: 'completed', attempts };
}

async function dispatch(job: string, attempts: number, payload: unknown): Promise<void> {
  switch (job) {
    case 'sample':
      // Fail on the first delivery so QStash retries; succeed from the 2nd.
      if (attempts < 2) {
        throw new JobError('sample job failed on first attempt (expected)');
      }
      return;
    case 'send-message': {
      const messageId = (payload as { messageId?: string })?.messageId;
      if (!messageId) throw new JobError('send-message: messageId missing');
      const { deliverMessage } = await import('@/lib/outbound');
      await deliverMessage(messageId);
      return;
    }
    case 'ai-reply': {
      const conversationId = (payload as { conversationId?: string })?.conversationId;
      if (!conversationId) throw new JobError('ai-reply: conversationId missing');
      const { runAiReply } = await import('@/lib/ai/run-reply');
      await runAiReply(conversationId);
      return;
    }
    default:
      throw new JobError(`Unknown job: ${job}`);
  }
}

export function isKnownJob(job: string): boolean {
  return job === 'sample' || job === 'send-message' || job === 'ai-reply';
}
