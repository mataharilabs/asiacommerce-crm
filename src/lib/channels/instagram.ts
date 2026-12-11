import 'server-only';

import crypto from 'node:crypto';
import type {
  ChannelAdapter,
  ConnectionState,
  MetaCredentials,
  NormalizedInbound,
  OutboundMessage,
  ParsedWebhook,
} from './types';

const GRAPH = 'https://graph.facebook.com/v21.0';

/**
 * Instagram messaging via the Meta Graph API (official — no gateway/QR).
 * Inbound arrives on /api/webhooks/meta/[channelId]; outbound posts to Graph.
 * Shares the Meta webhook shape with WhatsApp Cloud API (Fase 1c).
 */
export class InstagramAdapter implements ChannelAdapter {
  constructor(private creds: MetaCredentials) {}

  async send(message: OutboundMessage): Promise<{ id: string }> {
    if (message.type !== 'text') {
      throw new Error('Instagram: baru mendukung pesan teks untuk saat ini.');
    }
    const res = await fetch(`${GRAPH}/${this.creds.accountId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.creds.accessToken}` },
      body: JSON.stringify({ recipient: { id: message.to }, message: { text: message.body ?? '' } }),
    });
    if (!res.ok) throw new Error(`Instagram send ${res.status}: ${await res.text().catch(() => '')}`);
    const j = (await res.json()) as { message_id?: string };
    return { id: j.message_id ?? '' };
  }

  // The Meta webhook route parses batches via parseMessages(); this satisfies the
  // interface by returning the first message (or ignore).
  parseWebhook(payload: unknown): ParsedWebhook {
    const [first] = InstagramAdapter.parseMessages(payload, this.creds.accountId);
    return first ? { kind: 'message', message: first } : { kind: 'ignore' };
  }

  async connectionStatus(): Promise<{ state: ConnectionState }> {
    return { state: this.creds.accessToken ? 'connected' : 'disconnected' };
  }

  async qr(): Promise<{ qr: string | null; state: ConnectionState }> {
    // Official API — there is no QR pairing.
    return { qr: null, state: this.creds.accessToken ? 'connected' : 'disconnected' };
  }

  async logout(): Promise<void> {
    // Nothing to tear down server-side; the admin revokes tokens in Meta.
  }

  /** Verify Meta's X-Hub-Signature-256 over the raw request body. */
  static verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
    if (!header) return false;
    const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(header);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  /**
   * Flatten a Meta Instagram webhook payload into inbound messages. Skips echoes
   * (our own sends), delivery/read receipts, and non-text events we can't store.
   */
  static parseMessages(payload: unknown, selfId: string): NormalizedInbound[] {
    const p = payload as {
      object?: string;
      entry?: Array<{
        messaging?: Array<{
          sender?: { id?: string };
          timestamp?: number;
          message?: { mid?: string; text?: string; is_echo?: boolean };
        }>;
      }>;
    };
    if (!p?.entry) return [];
    const out: NormalizedInbound[] = [];
    for (const entry of p.entry) {
      for (const ev of entry.messaging ?? []) {
        const msg = ev.message;
        if (!msg || msg.is_echo || !msg.text) continue; // only real inbound text
        const from = ev.sender?.id ?? '';
        if (!from || from === selfId) continue;
        out.push({
          externalId: msg.mid ?? '',
          from,
          fromMe: false,
          type: 'text',
          body: msg.text,
          timestamp: ev.timestamp,
        });
      }
    }
    return out;
  }
}
