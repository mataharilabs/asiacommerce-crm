import 'server-only';

import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { channels, contacts, conversations, messages } from '@/db/schema';
import { canViewConversation } from '@/lib/auth';
import { getAdapter } from '@/lib/channels';
import type { MessageType } from '@/lib/channels/types';
import type { User } from '@/db/schema';

export class SendError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type SendInput = {
  body?: string;
  type?: MessageType;
  mediaUrl?: string;
  caption?: string;
  filename?: string;
  channelId?: string; // if provided by the client, must match the conversation's channel
};

export type SendResult = { messageId: string; externalId: string | null; status: string };

/**
 * Agent reply. Always leaves from the conversation's own number (rule 1); the
 * API rejects an attempt to send via any other channel. Baileys cannot start a
 * chat to a number that has never messaged (rule 10). The message is stored
 * `pending` and shown immediately, then the adapter sends it (QStash offload
 * deferred); status flips to sent/failed.
 */
export async function sendMessage(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  conversationId: string,
  input: SendInput,
): Promise<SendResult> {
  const db = getDb();

  const conv = (
    await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1)
  )[0];
  if (!conv) throw new SendError('Percakapan tidak ditemukan.', 404);
  if (!canViewConversation(user, conv)) throw new SendError('Forbidden.', 403);

  if (input.channelId && input.channelId !== conv.channelId) {
    throw new SendError('Balasan harus keluar dari nomor percakapan ini.', 422);
  }
  if (!conv.channelId) throw new SendError('Percakapan belum punya nomor pengirim.', 422);

  const channel = (
    await db.select().from(channels).where(eq(channels.id, conv.channelId)).limit(1)
  )[0];
  if (!channel) throw new SendError('Nomor pengirim tidak ditemukan.', 422);

  if (channel.provider === 'baileys' && !conv.lastInboundAt) {
    throw new SendError('Tidak bisa memulai chat baru ke nomor ini lewat Baileys.', 422);
  }

  const type: MessageType = input.type ?? 'text';
  if (type === 'text' && !input.body?.trim()) throw new SendError('Pesan kosong.', 422);

  const contact = conv.contactId
    ? (await db.select().from(contacts).where(eq(contacts.id, conv.contactId)).limit(1))[0]
    : undefined;
  const to = contact?.phoneE164 ?? '';
  if (!to) throw new SendError('Kontak tidak memiliki nomor.', 422);

  const now = new Date();
  const messageId = ulid();
  await db.insert(messages).values({
    id: messageId,
    conversationId,
    contactId: conv.contactId,
    channelId: channel.id,
    direction: 'out',
    senderType: 'agent',
    senderId: user.id,
    type,
    body: input.body ?? null,
    mediaPath: input.mediaUrl ?? null,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });
  await db
    .update(conversations)
    .set({ lastMessageAt: now, status: conv.status === 'new' ? 'open' : conv.status, updatedAt: now })
    .where(eq(conversations.id, conversationId));

  try {
    const { id } = await getAdapter(channel).send({
      to,
      type,
      body: input.body,
      mediaUrl: input.mediaUrl,
      caption: input.caption,
      filename: input.filename,
    });
    await db
      .update(messages)
      .set({ externalId: id, status: 'sent', updatedAt: new Date() })
      .where(eq(messages.id, messageId));
    return { messageId, externalId: id, status: 'sent' };
  } catch (error) {
    await db
      .update(messages)
      .set({ status: 'failed', error: error instanceof Error ? error.message : 'send failed', updatedAt: new Date() })
      .where(eq(messages.id, messageId));
    return { messageId, externalId: null, status: 'failed' };
  }
}
