import { beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { channels, contacts, conversations, messages, notes, teams } from '@/db/schema';
import { SendError, sendMessage } from '@/lib/outbound';
import { createNote } from '@/lib/notes';

const run = ulid().slice(-8).toLowerCase();
const admin = { id: ulid(), role: 'admin', teamId: null };
const teamId = ulid();
const channelId = ulid();
const contactId = ulid();
const convNoChannel = ulid();
const convNoInbound = ulid();
const convReady = ulid();

beforeAll(async () => {
  const db = getDb();
  const now = new Date();
  await db.insert(teams).values({ id: teamId, name: `T ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now });
  await db.insert(channels).values({ id: channelId, name: `WA ${run}`, type: 'whatsapp', provider: 'baileys', teamId, status: 'connected', createdAt: now, updatedAt: now });
  await db.insert(contacts).values({ id: contactId, name: `K ${run}`, phoneE164: `+62${run}`, createdAt: now, updatedAt: now });
  await db.insert(conversations).values([
    { id: convNoChannel, contactId, teamId, status: 'open', handledBy: 'human', unreadCount: 0, createdAt: now, updatedAt: now },
    { id: convNoInbound, contactId, teamId, channelId, status: 'new', handledBy: 'human', unreadCount: 0, lastInboundAt: null, createdAt: now, updatedAt: now },
    { id: convReady, contactId, teamId, channelId, status: 'open', handledBy: 'human', unreadCount: 0, lastInboundAt: now, createdAt: now, updatedAt: now },
  ]);
});

describe('outbound guards (rules 1 & 10)', () => {
  it('rejects a conversation without a sender number', async () => {
    await expect(sendMessage(admin, convNoChannel, { body: 'hai' })).rejects.toBeInstanceOf(SendError);
  });

  it('rejects starting a new Baileys chat with no prior inbound', async () => {
    await expect(sendMessage(admin, convNoInbound, { body: 'hai' })).rejects.toThrow(/Baileys/);
  });

  it('rejects sending via a different channel (reply-from lock)', async () => {
    await expect(
      sendMessage(admin, convReady, { body: 'hai', channelId: 'some-other-channel' }),
    ).rejects.toThrow(/nomor percakapan/);
  });
});

describe('internal notes are never sent (business rule)', () => {
  it('stores a note without creating any outbound message', async () => {
    await createNote(admin, convReady, 'Catatan rahasia');

    const noteRows = await getDb().select().from(notes).where(eq(notes.conversationId, convReady));
    expect(noteRows.some((n) => n.body === 'Catatan rahasia')).toBe(true);

    const outMsgs = await getDb()
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, convReady), eq(messages.direction, 'out')));
    expect(outMsgs.length).toBe(0);
  });
});
