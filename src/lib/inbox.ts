import 'server-only';

import { and, desc, eq, ilike, ne, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels, contacts, conversations, messages, notes, teams } from '@/db/schema';
import { canSeeAllTeams, canViewConversation } from '@/lib/auth';
import type { User } from '@/db/schema';

export type ConversationFilters = {
  filter?: 'all' | 'unanswered' | 'mine' | 'ai';
  teamId?: string;
  status?: string;
  assigneeId?: string;
  q?: string;
};

export type ConversationListItem = {
  id: string;
  contactId: string;
  contactName: string | null;
  phoneE164: string | null;
  teamId: string;
  teamName: string | null;
  status: string;
  handledBy: string;
  assigneeId: string | null;
  unreadCount: number;
  lastMessageAt: string | null;
  snippet: string | null;
};

export async function listConversations(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  opts: ConversationFilters = {},
): Promise<ConversationListItem[]> {
  const db = getDb();
  const where: SQL[] = [];

  // Team isolation (rule 11): agents only see their team.
  if (!canSeeAllTeams(user)) {
    where.push(eq(conversations.teamId, user.teamId ?? ''));
  } else if (opts.teamId) {
    where.push(eq(conversations.teamId, opts.teamId));
  }

  if (opts.status) {
    where.push(eq(conversations.status, opts.status));
  } else {
    where.push(ne(conversations.status, 'closed'));
  }

  if (opts.filter === 'mine') where.push(eq(conversations.assigneeId, user.id));
  if (opts.filter === 'ai') where.push(eq(conversations.handledBy, 'ai'));
  if (opts.filter === 'unanswered') {
    // Last activity was an inbound message (nothing sent since).
    where.push(
      sql`${conversations.lastInboundAt} is not null and (${conversations.lastMessageAt} is null or ${conversations.lastInboundAt} >= ${conversations.lastMessageAt})`,
    );
  }
  if (opts.assigneeId) where.push(eq(conversations.assigneeId, opts.assigneeId));

  if (opts.q) {
    const like = `%${opts.q}%`;
    where.push(
      or(
        ilike(contacts.name, like),
        ilike(contacts.phoneE164, like),
        sql`exists (select 1 from messages m where m.conversation_id = ${conversations.id} and m.body ilike ${like})`,
      )!,
    );
  }

  const snippet = sql<
    string | null
  >`(select m.body from messages m where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`;

  const rows = await db
    .select({
      id: conversations.id,
      contactId: conversations.contactId,
      contactName: contacts.name,
      phoneE164: contacts.phoneE164,
      teamId: conversations.teamId,
      teamName: teams.name,
      status: conversations.status,
      handledBy: conversations.handledBy,
      assigneeId: conversations.assigneeId,
      unreadCount: conversations.unreadCount,
      lastMessageAt: conversations.lastMessageAt,
      snippet,
    })
    .from(conversations)
    .leftJoin(contacts, eq(contacts.id, conversations.contactId))
    .leftJoin(teams, eq(teams.id, conversations.teamId))
    .where(and(...where))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(100);

  return rows.map((r) => ({
    ...r,
    lastMessageAt: r.lastMessageAt ? r.lastMessageAt.toISOString() : null,
  }));
}

export type ThreadMessage = {
  id: string;
  direction: string;
  senderType: string;
  type: string;
  body: string | null;
  mediaPath: string | null;
  mediaMime: string | null;
  status: string;
  error: string | null;
  createdAt: string | null;
};

export type ConversationDetail = {
  id: string;
  contactId: string;
  contactName: string | null;
  phoneE164: string | null;
  teamId: string;
  teamName: string | null;
  channelName: string | null;
  channelProvider: string | null;
  status: string;
  handledBy: string;
  assigneeId: string | null;
  messages: ThreadMessage[];
};

export async function getConversationDetail(
  user: Pick<User, 'role' | 'teamId'>,
  conversationId: string,
): Promise<ConversationDetail | null | 'forbidden'> {
  const db = getDb();
  const conv = (
    await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1)
  )[0];
  if (!conv) return null;
  if (!canViewConversation(user, conv)) return 'forbidden';

  const contact = conv.contactId
    ? (await db.select().from(contacts).where(eq(contacts.id, conv.contactId)).limit(1))[0]
    : undefined;
  const team = (await db.select().from(teams).where(eq(teams.id, conv.teamId)).limit(1))[0];
  const channel = conv.channelId
    ? (await db.select().from(channels).where(eq(channels.id, conv.channelId)).limit(1))[0]
    : undefined;

  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(messages.createdAt);

  const convNotes = await db
    .select()
    .from(notes)
    .where(eq(notes.conversationId, conversationId));

  const thread: ThreadMessage[] = [
    ...msgs.map((m) => ({
      id: m.id,
      direction: m.direction,
      senderType: m.senderType,
      type: m.type,
      body: m.body ?? null,
      mediaPath: m.mediaPath ?? null,
      mediaMime: m.mediaMime ?? null,
      status: m.status,
      error: m.error ?? null,
      createdAt: m.createdAt ? m.createdAt.toISOString() : null,
    })),
    ...convNotes.map((n) => ({
      id: n.id,
      direction: 'note',
      senderType: 'note',
      type: 'note',
      body: n.body,
      mediaPath: null,
      mediaMime: null,
      status: 'sent',
      error: null,
      createdAt: n.createdAt ? n.createdAt.toISOString() : null,
    })),
  ].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));

  return {
    id: conv.id,
    contactId: conv.contactId,
    contactName: contact?.name ?? null,
    phoneE164: contact?.phoneE164 ?? null,
    teamId: conv.teamId,
    teamName: team?.name ?? null,
    channelName: channel?.name ?? null,
    channelProvider: channel?.provider ?? null,
    status: conv.status,
    handledBy: conv.handledBy,
    assigneeId: conv.assigneeId ?? null,
    messages: thread,
  };
}
