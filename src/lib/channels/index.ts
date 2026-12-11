import 'server-only';

import { decryptJson } from '@/lib/crypto';
import type { Channel } from '@/db/schema';
import { BaileysGatewayAdapter } from './baileys';
import { InstagramAdapter } from './instagram';
import type { BaileysCredentials, ChannelAdapter, MetaCredentials } from './types';

export function getAdapter(channel: Pick<Channel, 'provider' | 'credentials'>): ChannelAdapter {
  const creds = channel.credentials ? decryptJson<Record<string, string>>(channel.credentials) : {};

  switch (channel.provider) {
    case 'baileys':
      return new BaileysGatewayAdapter(creds as unknown as BaileysCredentials);
    case 'meta':
      return new InstagramAdapter(creds as unknown as MetaCredentials);
    // case 'cloud_api': return new WhatsAppCloudAdapter(...)  // Fase 1c WA
    default:
      throw new Error(`Unknown channel provider: ${channel.provider}`);
  }
}

export * from './types';
