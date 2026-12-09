import 'server-only';

import { getPusher } from '@/lib/pusher';

// No-op unless Pusher is configured (so dev/CI without creds just works).
function enabled(): boolean {
  return Boolean(process.env.PUSHER_APP_ID && process.env.PUSHER_SECRET);
}

async function safeTrigger(channel: string, event: string, data: unknown): Promise<void> {
  if (!enabled()) return;
  try {
    await getPusher().trigger(channel, event, data);
  } catch {
    // realtime is best-effort; never fail the request because of it
  }
}

/** Left-column list should reload (new/changed conversation in a team). */
export async function emitInboxRefresh(teamId: string): Promise<void> {
  await safeTrigger(`private-team.${teamId}`, 'inbox.refresh', {});
}

/** Open thread should reload (new message / status / action). */
export async function emitThreadRefresh(conversationId: string): Promise<void> {
  await safeTrigger(`private-conversation.${conversationId}`, 'thread.refresh', {});
}

/** Per-user notification (browser notif + sound) for a new inbound in "mine". */
export async function emitNotify(userId: string, data: Record<string, unknown>): Promise<void> {
  await safeTrigger(`private-user.${userId}`, 'notify', data);
}

export async function emitActivity(teamId: string, conversationId: string): Promise<void> {
  await emitInboxRefresh(teamId);
  await emitThreadRefresh(conversationId);
}
