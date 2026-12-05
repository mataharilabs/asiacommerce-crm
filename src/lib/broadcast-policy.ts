import { canAccessTeam, canViewConversation } from './auth';
import type { Conversation, User } from '@/db/schema';

type ConversationLookup = (id: string) => Promise<Pick<Conversation, 'teamId'> | null>;

/**
 * Pure Pusher channel authorization (AC #5), with the conversation lookup
 * injected so it is testable without a request context or live DB.
 */
export async function authorizeChannel(
  user: Pick<User, 'id' | 'role' | 'teamId'>,
  channel: string,
  getConversation: ConversationLookup,
): Promise<boolean> {
  const name = channel.replace(/^private-/, '').replace(/^presence-/, '');

  if (name.startsWith('team.')) {
    return canAccessTeam(user, name.slice('team.'.length));
  }

  if (name.startsWith('conversation.')) {
    const conv = await getConversation(name.slice('conversation.'.length));
    return !!conv && canViewConversation(user, conv);
  }

  if (name.startsWith('user.')) {
    return user.id === name.slice('user.'.length);
  }

  return false;
}
