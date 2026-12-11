import 'server-only';

import { and, desc, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { aiDrafts, type AiDraft } from '@/db/schema';

/** Replace any pending draft for a conversation with a fresh one. */
export async function upsertPendingDraft(
  conversationId: string,
  teamId: string,
  body: string,
  source: 'auto' | 'manual',
): Promise<AiDraft> {
  const db = getDb();
  const now = new Date();
  await db
    .delete(aiDrafts)
    .where(and(eq(aiDrafts.conversationId, conversationId), eq(aiDrafts.status, 'pending')));
  const row = {
    id: ulid(),
    conversationId,
    teamId,
    body,
    source,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(aiDrafts).values(row);
  return row as AiDraft;
}

export async function getPendingDraft(conversationId: string): Promise<AiDraft | undefined> {
  return (
    await getDb()
      .select()
      .from(aiDrafts)
      .where(and(eq(aiDrafts.conversationId, conversationId), eq(aiDrafts.status, 'pending')))
      .orderBy(desc(aiDrafts.createdAt))
      .limit(1)
  )[0];
}

export async function setDraftStatus(id: string, status: 'used' | 'discarded'): Promise<void> {
  await getDb().update(aiDrafts).set({ status, updatedAt: new Date() }).where(eq(aiDrafts.id, id));
}
