import 'server-only';

import { and, eq, ne } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { conversationEvents, conversations, messages, teams, users } from '@/db/schema';
import { canAccessTeam, canViewConversation } from '@/lib/auth';
import { SendError } from '@/lib/outbound';
import { emitActivity, emitInboxRefresh } from '@/lib/realtime';
import type { User } from '@/db/schema';

const STATUSES = ['new', 'open', 'waiting', 'closed'];

async function loadConversation(user: Pick<User, 'role' | 'teamId'>, id: string) {
  const conv = (
    await getDb().select().from(conversations).where(eq(conversations.id, id)).limit(1)
  )[0];
  if (!conv) throw new SendError('Percakapan tidak ditemukan.', 404);
  if (!canViewConversation(user, conv)) throw new SendError('Forbidden.', 403);
  return conv;
}

async function userName(id: string | null): Promise<string> {
  if (!id) return 'seseorang';
  const u = (await getDb().select({ name: users.name }).from(users).where(eq(users.id, id)).limit(1))[0];
  return u?.name ?? 'seseorang';
}

/** Records the audit event AND a system message visible in the thread. */
async function logSystem(
  conversationId: string,
  actorId: string | null,
  type: string,
  meta: Record<string, unknown>,
  body: string,
): Promise<void> {
  const db = getDb();
  const now = new Date();
  await db.insert(conversationEvents).values({
    id: ulid(),
    conversationId,
    type,
    actorType: 'user',
    actorId,
    meta,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(messages).values({
    id: ulid(),
    conversationId,
    direction: 'system',
    senderType: 'system',
    type: 'system',
    body,
    status: 'sent',
    createdAt: now,
    updatedAt: now,
  });
}

/** Take or reassign. Taking over also parks AI → human (rule 8). */
export async function assignConversation(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  assigneeId: string,
): Promise<void> {
  const conv = await loadConversation(user, conversationId);
  const now = new Date();
  const takingSelf = assigneeId === user.id;

  await getDb()
    .update(conversations)
    .set({ assigneeId, handledBy: 'human', updatedAt: now })
    .where(eq(conversations.id, conversationId));

  const name = await userName(assigneeId);
  await logSystem(
    conversationId,
    user.id,
    takingSelf && conv.assigneeId !== user.id ? 'takeover' : 'assigned',
    { assigneeId, previous: conv.assigneeId },
    takingSelf ? `Diambil oleh ${name}` : `Ditugaskan ke ${name}`,
  );
  await emitActivity(conv.teamId, conversationId);
}

/** Move the conversation to another team (rule 5). */
export async function transferTeam(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  toTeamId: string,
): Promise<void> {
  const conv = await loadConversation(user, conversationId);
  if (toTeamId === conv.teamId) throw new SendError('Percakapan sudah di tim ini.', 422);

  const db = getDb();
  const team = (await db.select().from(teams).where(eq(teams.id, toTeamId)).limit(1))[0];
  if (!team) throw new SendError('Tim tujuan tidak ditemukan.', 422);

  // Partial unique (contact_id, team_id) WHERE status <> closed.
  const clash = (
    await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.contactId, conv.contactId),
          eq(conversations.teamId, toTeamId),
          ne(conversations.status, 'closed'),
        ),
      )
      .limit(1)
  )[0];
  if (clash) throw new SendError('Kontak sudah punya percakapan aktif di tim tujuan.', 422);

  const now = new Date();
  await db
    .update(conversations)
    .set({ teamId: toTeamId, assigneeId: null, updatedAt: now })
    .where(eq(conversations.id, conversationId));
  await logSystem(conversationId, user.id, 'transferred', { from: conv.teamId, to: toTeamId }, `Dipindahkan ke tim ${team.name}`);
  await emitInboxRefresh(conv.teamId); // tim lama
  await emitActivity(toTeamId, conversationId); // tim baru + thread
}

/** Open a second conversation for the same contact in another team (rule 5). */
export async function openForTeam(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  toTeamId: string,
): Promise<{ conversationId: string; created: boolean }> {
  const conv = await loadConversation(user, conversationId);
  const db = getDb();
  const team = (await db.select().from(teams).where(eq(teams.id, toTeamId)).limit(1))[0];
  if (!team) throw new SendError('Tim tujuan tidak ditemukan.', 422);

  const existing = (
    await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.contactId, conv.contactId),
          eq(conversations.teamId, toTeamId),
          ne(conversations.status, 'closed'),
        ),
      )
      .limit(1)
  )[0];
  if (existing) return { conversationId: existing.id, created: false };

  const now = new Date();
  const newId = ulid();
  await db.insert(conversations).values({
    id: newId,
    contactId: conv.contactId,
    teamId: toTeamId,
    channelId: conv.channelId,
    status: 'new',
    handledBy: 'human',
    unreadCount: 0,
    lastMessageAt: now,
    createdAt: now,
    updatedAt: now,
  });
  await logSystem(newId, user.id, 'status_changed', { openedFrom: conversationId, team: toTeamId }, `Dibuka untuk tim ${team.name}`);
  await emitActivity(toTeamId, newId);
  return { conversationId: newId, created: true };
}

export async function setStatus(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  status: string,
): Promise<void> {
  if (!STATUSES.includes(status)) throw new SendError('Status tidak valid.', 422);
  const conv = await loadConversation(user, conversationId);
  if (status === conv.status) return;

  const now = new Date();
  await getDb()
    .update(conversations)
    .set({ status, updatedAt: now })
    .where(eq(conversations.id, conversationId));
  const label = status === 'closed' ? 'Percakapan ditandai selesai' : `Status diubah ke ${status}`;
  await logSystem(conversationId, user.id, 'status_changed', { from: conv.status, to: status }, label);
  await emitActivity(conv.teamId, conversationId);
}

/** Agents of a team, for the reassign dropdown. */
export async function listTeamAgents(
  user: Pick<User, 'role' | 'teamId'>,
  teamId: string,
): Promise<Array<{ id: string; name: string; isOnline: boolean }>> {
  if (!canAccessTeam(user, teamId)) throw new SendError('Forbidden.', 403);
  const rows = await getDb()
    .select({ id: users.id, name: users.name, isOnline: users.isOnline })
    .from(users)
    .where(eq(users.teamId, teamId));
  return rows;
}
