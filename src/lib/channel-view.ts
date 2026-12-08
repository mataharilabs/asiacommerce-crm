import type { Channel } from '@/db/schema';

/** Public channel shape — never exposes the encrypted `credentials`. */
export type ChannelView = {
  id: string;
  name: string;
  type: string;
  provider: string;
  phoneE164: string | null;
  teamId: string | null;
  status: string;
  connectedAt: string | null;
};

export function toChannelView(c: Channel): ChannelView {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    provider: c.provider,
    phoneE164: c.phoneE164 ?? null,
    teamId: c.teamId ?? null,
    status: c.status,
    connectedAt: c.connectedAt ? c.connectedAt.toISOString() : null,
  };
}
