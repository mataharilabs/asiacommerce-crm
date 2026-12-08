import { describe, expect, it } from 'vitest';
import { BaileysGatewayAdapter } from '@/lib/channels/baileys';

const adapter = new BaileysGatewayAdapter({
  gatewayUrl: 'https://gw.example',
  apiKey: 'k',
  webhookSecret: 's',
});

describe('BaileysGatewayAdapter.parseWebhook', () => {
  it('parses an inbound text message', () => {
    const parsed = adapter.parseWebhook({
      event: 'message',
      id: 'wamid.1',
      from: '628123@s.whatsapp.net',
      fromMe: false,
      pushName: 'Budi',
      type: 'text',
      body: 'Halo',
    });
    expect(parsed.kind).toBe('message');
    if (parsed.kind === 'message') {
      expect(parsed.message.externalId).toBe('wamid.1');
      expect(parsed.message.body).toBe('Halo');
      expect(parsed.message.fromMe).toBe(false);
    }
  });

  it('ignores group and status-broadcast messages', () => {
    expect(adapter.parseWebhook({ event: 'message', from: '123@g.us' }).kind).toBe('ignore');
    expect(adapter.parseWebhook({ event: 'message', from: 'status@broadcast' }).kind).toBe('ignore');
  });

  it('parses status and connection events', () => {
    expect(adapter.parseWebhook({ event: 'status', id: 'x', status: 'read' })).toMatchObject({
      kind: 'status',
      update: { status: 'read' },
    });
    expect(adapter.parseWebhook({ event: 'connection', state: 'qr_required' })).toMatchObject({
      kind: 'connection',
      state: 'pending_qr',
    });
  });

  it('ignores unknown events', () => {
    expect(adapter.parseWebhook({ event: 'whatever' }).kind).toBe('ignore');
  });
});
