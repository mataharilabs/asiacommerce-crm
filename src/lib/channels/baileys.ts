import type {
  BaileysCredentials,
  ChannelAdapter,
  ConnectionState,
  OutboundMessage,
  ParsedWebhook,
} from './types';

/**
 * Talks to a `mataharilabs/wa-gateway` instance (one per number). The gateway's
 * webhook contract (see Fase 1a-G): each event posts JSON with an `event` field.
 *   - message:    { event:'message', id, from, fromMe, pushName, type, body?, mediaUrl?, mediaMime?, quotedId?, timestamp? }
 *   - status:     { event:'status', id, status:'sent'|'delivered'|'read'|'failed', error? }
 *   - connection: { event:'connection', state:'connected'|'disconnected'|'qr_required' }
 */
export class BaileysGatewayAdapter implements ChannelAdapter {
  constructor(private readonly creds: BaileysCredentials) {}

  private async call(path: string, init?: RequestInit): Promise<Response> {
    const url = this.creds.gatewayUrl.replace(/\/$/, '') + path;
    return fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.creds.apiKey}`,
        ...(init?.headers ?? {}),
      },
    });
  }

  async send(message: OutboundMessage): Promise<{ id: string }> {
    const isMedia = message.type !== 'text';
    const path = isMedia ? '/send-media' : '/send';
    const body = isMedia
      ? {
          to: message.to,
          type: message.type,
          url: message.mediaUrl,
          caption: message.caption ?? message.body,
          filename: message.filename,
        }
      : { to: message.to, message: message.body };

    const res = await this.call(path, { method: 'POST', body: JSON.stringify(body) });
    if (!res.ok) {
      throw new Error(`Gateway send failed: ${res.status} ${await res.text().catch(() => '')}`);
    }
    const json = (await res.json()) as { id?: string };
    if (!json.id) throw new Error('Gateway did not return a message id');
    return { id: json.id };
  }

  async connectionStatus(): Promise<{ state: ConnectionState }> {
    const res = await this.call('/status');
    if (!res.ok) return { state: 'disconnected' };
    const json = (await res.json()) as { status?: string; connected?: boolean };
    if (json.connected) return { state: 'connected' };
    return { state: mapConnection(json.status ?? 'disconnected') };
  }

  async qr(): Promise<{ qr: string | null; state: ConnectionState }> {
    const res = await this.call('/qr');
    if (!res.ok) return { qr: null, state: 'disconnected' };
    const json = (await res.json()) as { qr?: string; status?: string; connected?: boolean };
    if (json.connected) return { qr: null, state: 'connected' };
    return {
      qr: json.qr ?? null,
      state: mapConnection(json.status ?? (json.qr ? 'qr_required' : 'disconnected')),
    };
  }

  async logout(): Promise<void> {
    await this.call('/logout', { method: 'POST' });
  }

  parseWebhook(payload: unknown): ParsedWebhook {
    const p = payload as Record<string, unknown>;
    const event = String(p?.event ?? '');

    if (event === 'message') {
      // Ignore group / status-broadcast messages the gateway may still forward.
      const from = String(p.from ?? '');
      if (!from || from.endsWith('@g.us') || from === 'status@broadcast') {
        return { kind: 'ignore' };
      }
      return {
        kind: 'message',
        message: {
          externalId: String(p.id ?? ''),
          from,
          fromJid: p.fromJid ? String(p.fromJid) : undefined,
          fromMe: Boolean(p.fromMe),
          pushName: p.pushName ? String(p.pushName) : undefined,
          type: normalizeType(String(p.type ?? 'text')),
          body: p.body != null ? String(p.body) : undefined,
          mediaUrl: p.mediaUrl ? String(p.mediaUrl) : undefined,
          mediaMime: p.mediaMime ? String(p.mediaMime) : undefined,
          quotedExternalId: p.quotedId ? String(p.quotedId) : undefined,
          timestamp: typeof p.timestamp === 'number' ? p.timestamp : undefined,
        },
      };
    }

    if (event === 'status') {
      return {
        kind: 'status',
        update: {
          externalId: String(p.id ?? ''),
          status: normalizeStatus(String(p.status ?? '')),
          error: p.error ? String(p.error) : undefined,
        },
      };
    }

    if (event === 'connection') {
      return { kind: 'connection', state: mapConnection(String(p.state ?? '')) };
    }

    return { kind: 'ignore' };
  }
}

function mapConnection(s: string): ConnectionState {
  if (s === 'connected') return 'connected';
  if (s === 'qr_required' || s === 'pending_qr') return 'pending_qr';
  return 'disconnected';
}

function normalizeType(t: string): OutboundMessage['type'] {
  const allowed = ['text', 'image', 'document', 'audio', 'video', 'template'];
  return (allowed.includes(t) ? t : 'text') as OutboundMessage['type'];
}

function normalizeStatus(s: string): 'sent' | 'delivered' | 'read' | 'failed' {
  const allowed = ['sent', 'delivered', 'read', 'failed'];
  return (allowed.includes(s) ? s : 'sent') as 'sent' | 'delivered' | 'read' | 'failed';
}
