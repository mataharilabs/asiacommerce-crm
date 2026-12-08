import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels } from '@/db/schema';
import { getAdapter } from '@/lib/channels';
import type { BaileysCredentials } from '@/lib/channels/types';
import { decryptJson } from '@/lib/crypto';
import { ingestMessage, setChannelConnection, updateMessageStatus } from '@/lib/inbound';
import { verifyHmacSignature } from '@/lib/webhook-signature';
import { logWebhook } from '@/lib/webhook-log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return { raw };
  }
}

/**
 * Baileys gateway webhook (BRIEF Fase 1a). Verifies the per-channel HMAC
 * signature, logs the payload, then processes inline (QStash offload comes with
 * the realtime work). Idempotent via (channel_id, external_id) dedupe.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ channel: string }> }) {
  const { channel: channelId } = await ctx.params;
  const raw = await req.text();

  const channel = (
    await getDb().select().from(channels).where(eq(channels.id, channelId)).limit(1)
  )[0];
  if (!channel) {
    return NextResponse.json({ message: 'Unknown channel' }, { status: 404 });
  }

  let creds: BaileysCredentials | null = null;
  try {
    creds = channel.credentials ? decryptJson<BaileysCredentials>(channel.credentials) : null;
  } catch {
    creds = null;
  }

  const signature = req.headers.get('x-signature') ?? '';
  if (!creds?.webhookSecret || !verifyHmacSignature(raw, signature, creds.webhookSecret)) {
    await logWebhook(`baileys:${channelId}`, safeJson(raw), 'invalid signature');
    return NextResponse.json({ message: 'Invalid signature' }, { status: 401 });
  }

  const payload = safeJson(raw);
  await logWebhook(`baileys:${channelId}`, payload, null);

  try {
    const parsed = getAdapter(channel).parseWebhook(payload);
    if (parsed.kind === 'message') {
      await ingestMessage(channelId, parsed.message);
    } else if (parsed.kind === 'status') {
      await updateMessageStatus(channelId, parsed.update);
    } else if (parsed.kind === 'connection') {
      await setChannelConnection(channelId, parsed.state);
    }
  } catch (error) {
    await logWebhook(
      `baileys:${channelId}`,
      payload,
      error instanceof Error ? error.message : 'processing error',
    );
  }

  return NextResponse.json({ ok: true });
}
