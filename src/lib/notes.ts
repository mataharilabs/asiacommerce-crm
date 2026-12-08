import 'server-only';

import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { conversations, notes } from '@/db/schema';
import { canViewConversation } from '@/lib/auth';
import { SendError } from '@/lib/outbound';
import type { User } from '@/db/schema';

/**
 * Internal note. Stored in `notes` and shown in the thread, but NEVER sent to
 * the customer (BRIEF business rule: notes never leave the CRM).
 */
export async function createNote(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  body: string,
): Promise<{ id: string }> {
  if (!body.trim()) throw new SendError('Catatan kosong.', 422);

  const db = getDb();
  const conv = (
    await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1)
  )[0];
  if (!conv) throw new SendError('Percakapan tidak ditemukan.', 404);
  if (!canViewConversation(user, conv)) throw new SendError('Forbidden.', 403);

  const id = ulid();
  const now = new Date();
  await db
    .insert(notes)
    .values({ id, conversationId, userId: user.id, body, createdAt: now, updatedAt: now });
  return { id };
}
