/**
 * Channel abstraction (BRIEF "Adapter channel"). The inbox never knows which
 * adapter is in use; adding Instagram later is just another implementation.
 */

export type MessageType = 'text' | 'image' | 'document' | 'audio' | 'video' | 'template';

export type NormalizedInbound = {
  externalId: string;
  from: string; // raw sender number — caller normalises to E.164 (display/match)
  fromJid?: string; // full WhatsApp JID (…@s.whatsapp.net or …@lid) for exact replies
  fromMe: boolean;
  pushName?: string;
  type: MessageType;
  body?: string;
  mediaUrl?: string;
  mediaMime?: string;
  quotedExternalId?: string;
  timestamp?: number;
};

export type NormalizedStatus = {
  externalId: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  error?: string;
};

export type ConnectionState = 'connected' | 'disconnected' | 'pending_qr';

export type ParsedWebhook =
  | { kind: 'message'; message: NormalizedInbound }
  | { kind: 'status'; update: NormalizedStatus }
  | { kind: 'connection'; state: ConnectionState }
  | { kind: 'ignore' };

export type OutboundMessage = {
  to: string;
  type: MessageType;
  body?: string;
  mediaUrl?: string;
  caption?: string;
  filename?: string;
};

export interface ChannelAdapter {
  send(message: OutboundMessage): Promise<{ id: string }>;
  parseWebhook(payload: unknown): ParsedWebhook;
  connectionStatus(): Promise<{ state: ConnectionState }>;
  qr(): Promise<{ qr: string | null; state: ConnectionState }>;
  logout(): Promise<void>;
}

/** Decrypted shape of a Baileys channel's `credentials` column. */
export type BaileysCredentials = {
  gatewayUrl: string;
  apiKey: string;
  webhookSecret: string;
};

/** Decrypted shape of a Meta (Instagram / WhatsApp Cloud API) channel's creds. */
export type MetaCredentials = {
  // Instagram: the IG user id that sends/receives. WA Cloud API: the phone number id.
  accountId: string;
  accessToken: string; // Graph API access token (System User / Page)
  appSecret: string; // for X-Hub-Signature-256 verification
  verifyToken: string; // for the GET webhook verification handshake
};
