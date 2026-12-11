import 'server-only';

import { and, eq, ne, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import {
  channels,
  contactIdentities,
  contacts,
  conversationEvents,
  conversations,
  messages,
  users,
} from '@/db/schema';
import { normalizeE164 } from './phone';
import { emitActivity, emitNotify, emitThreadRefresh } from './realtime';
import type { NormalizedInbound, NormalizedStatus, ConnectionState } from './channels/types';

export type IngestResult = {
  deduped: boolean;
  conversationId?: string;
  messageId?: string;
  createdConversation?: boolean;
};

/**
 * Route an inbound (or from-phone) WhatsApp message into the thread model
 * (BRIEF rules 4–7): match the contact by E.164, find the team's active
 * conversation (or open a new one), round-robin assign, dedupe by external id.
 */
export async function ingestMessage(channelId: string, inbound: NormalizedInbound): Promise<IngestResult> {
  const db = getDb();
  const now = new Date();

  // Dedupe webhook retries by (channel_id, external_id).
  if (inbound.externalId) {
    const dup = (
      await db
        .select({ id: messages.id, conversationId: messages.conversationId })
        .from(messages)
        .where(and(eq(messages.channelId, channelId), eq(messages.externalId, inbound.externalId)))
        .limit(1)
    )[0];
    if (dup) {
      return { deduped: true, conversationId: dup.conversationId, messageId: dup.id };
    }
  }

  const channel = (
    await db.select().from(channels).where(eq(channels.id, channelId)).limit(1)
  )[0];
  if (!channel) throw new Error(`Unknown channel: ${channelId}`);
  if (!channel.teamId) throw new Error(`Channel ${channelId} has no team`);
  const teamId = channel.teamId;

  // WhatsApp matches contacts by phone; other channels (Instagram, …) have no
  // phone, so match by the channel-scoped sender id instead.
  const channelType = channel.type;
  let contactId: string;
  let identityExternalId: string;
  if (channelType === 'whatsapp') {
    const phone = normalizeE164(inbound.from);
    contactId = await resolveContact(phone, inbound.pushName);
    // Store the full WhatsApp JID (…@s.whatsapp.net or …@lid) so replies can go
    // back to the exact JID — a LID sender has no usable phone number.
    identityExternalId = inbound.fromJid || inbound.from;
  } else {
    identityExternalId = inbound.from;
    contactId = await resolveContactByIdentity(channelType, identityExternalId, inbound.pushName);
  }
  await ensureIdentity(contactId, channelType, identityExternalId);

  const isInbound = !inbound.fromMe;
  const { conversationId, created } = await resolveConversation(contactId, teamId, channelId, isInbound, now);

  const messageId = ulid();
  await db.insert(messages).values({
    id: messageId,
    conversationId,
    contactId,
    channelId,
    direction: isInbound ? 'in' : 'out',
    senderType: isInbound ? 'contact' : 'agent',
    type: inbound.type,
    body: inbound.body ?? null,
    mediaPath: inbound.mediaUrl ?? null,
    mediaMime: inbound.mediaMime ?? null,
    externalId: inbound.externalId || null,
    status: isInbound ? 'delivered' : 'sent',
    createdAt: now,
    updatedAt: now,
  });

  await db
    .update(conversations)
    .set({
      lastMessageAt: now,
      ...(isInbound
        ? { lastInboundAt: now, unreadCount: sql`${conversations.unreadCount} + 1` }
        : {}),
      updatedAt: now,
    })
    .where(eq(conversations.id, conversationId));

  await emitActivity(teamId, conversationId);
  if (isInbound) {
    const assigneeId = (
      await db
        .select({ assigneeId: conversations.assigneeId })
        .from(conversations)
        .where(eq(conversations.id, conversationId))
        .limit(1)
    )[0]?.assigneeId;
    if (assigneeId) {
      await emitNotify(assigneeId, { conversationId, preview: inbound.body ?? '[media]' });
    }
    // Auto AI reply (Slice 3b) — gated by agent auto_run + unassigned; async via
    // QStash. Never let an AI hiccup break message ingestion.
    try {
      const { maybeEnqueueAiReply } = await import('./ai/run-reply');
      await maybeEnqueueAiReply({ conversationId, teamId, assigneeId: assigneeId ?? null, body: inbound.body ?? null });
    } catch {
      // ignore — the message is already stored
    }
  }

  return { deduped: false, conversationId, messageId, createdConversation: created };
}

async function resolveContact(phone: string, pushName?: string): Promise<string> {
  const db = getDb();
  const now = new Date();

  if (phone) {
    const existing = (
      await db.select({ id: contacts.id }).from(contacts).where(eq(contacts.phoneE164, phone)).limit(1)
    )[0];
    if (existing) return existing.id;
  }

  const id = ulid();
  await db.insert(contacts).values({
    id,
    name: pushName ?? phone ?? null,
    phoneE164: phone || null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

/** Non-WhatsApp contact lookup: by existing channel identity, else create. */
async function resolveContactByIdentity(
  channelType: string,
  externalId: string,
  pushName?: string,
): Promise<string> {
  const db = getDb();
  const existing = (
    await db
      .select({ contactId: contactIdentities.contactId })
      .from(contactIdentities)
      .where(and(eq(contactIdentities.channelType, channelType), eq(contactIdentities.externalId, externalId)))
      .limit(1)
  )[0];
  if (existing) return existing.contactId;

  const now = new Date();
  const id = ulid();
  await db.insert(contacts).values({ id, name: pushName ?? null, phoneE164: null, createdAt: now, updatedAt: now });
  return id;
}

async function ensureIdentity(contactId: string, channelType: string, externalId: string): Promise<void> {
  const db = getDb();
  const existing = (
    await db
      .select({ id: contactIdentities.id })
      .from(contactIdentities)
      .where(and(eq(contactIdentities.channelType, channelType), eq(contactIdentities.externalId, externalId)))
      .limit(1)
  )[0];
  if (existing) return;
  const now = new Date();
  await db
    .insert(contactIdentities)
    .values({ id: ulid(), contactId, channelType, externalId, createdAt: now, updatedAt: now });
}

async function resolveConversation(
  contactId: string,
  teamId: string,
  channelId: string,
  isInbound: boolean,
  now: Date,
): Promise<{ conversationId: string; created: boolean }> {
  const db = getDb();

  // One active conversation per (contact, team): status <> closed.
  const active = (
    await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.contactId, contactId),
          eq(conversations.teamId, teamId),
          ne(conversations.status, 'closed'),
        ),
      )
      .limit(1)
  )[0];

  if (active) {
    // Inbound to a 'waiting' conversation reopens it to 'open' (rule 7).
    if (isInbound && active.status === 'waiting') {
      await db
        .update(conversations)
        .set({ status: 'open', updatedAt: now })
        .where(eq(conversations.id, active.id));
      await logEvent(active.id, 'status_changed', { from: 'waiting', to: 'open' });
    }
    return { conversationId: active.id, created: false };
  }

  const conversationId = ulid();
  const assigneeId = await pickAssignee(teamId);
  await db.insert(conversations).values({
    id: conversationId,
    contactId,
    teamId,
    channelId,
    status: 'new',
    handledBy: 'human',
    assigneeId,
    unreadCount: 0,
    lastMessageAt: now,
    lastInboundAt: isInbound ? now : null,
    createdAt: now,
    updatedAt: now,
  });

  if (assigneeId) {
    await logEvent(conversationId, 'assigned', { assigneeId, rule: 'round_robin' });
  }

  return { conversationId, created: true };
}

/** Round-robin: least-loaded online agent in the team (rule 6). */
async function pickAssignee(teamId: string): Promise<string | null> {
  const db = getDb();
  const online = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.teamId, teamId), eq(users.isOnline, true)));
  if (online.length === 0) return null;

  let best: string | null = null;
  let bestCount = Number.POSITIVE_INFINITY;
  for (const agent of online) {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(conversations)
      .where(and(eq(conversations.assigneeId, agent.id), ne(conversations.status, 'closed')));
    if (count < bestCount) {
      bestCount = count;
      best = agent.id;
    }
  }
  return best;
}

async function logEvent(conversationId: string, type: string, meta: Record<string, unknown>): Promise<void> {
  const db = getDb();
  const now = new Date();
  await db.insert(conversationEvents).values({
    id: ulid(),
    conversationId,
    type,
    actorType: 'system',
    meta,
    createdAt: now,
    updatedAt: now,
  });
}

/** Delivery receipts from the gateway update the matching outbound message. */
export async function updateMessageStatus(channelId: string, update: NormalizedStatus): Promise<boolean> {
  const db = getDb();
  const msg = (
    await db
      .select({ id: messages.id, conversationId: messages.conversationId })
      .from(messages)
      .where(and(eq(messages.channelId, channelId), eq(messages.externalId, update.externalId)))
      .limit(1)
  )[0];
  if (!msg) return false;
  await db
    .update(messages)
    .set({ status: update.status, error: update.error ?? null, updatedAt: new Date() })
    .where(eq(messages.id, msg.id));
  await emitThreadRefresh(msg.conversationId);
  return true;
}

export async function setChannelConnection(channelId: string, state: ConnectionState): Promise<void> {
  const db = getDb();
  const now = new Date();
  await db
    .update(channels)
    .set({ status: state, connectedAt: state === 'connected' ? now : null, updatedAt: now })
    .where(eq(channels.id, channelId));
}
