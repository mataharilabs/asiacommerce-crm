import 'server-only';

import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { users, type Conversation, type User } from '@/db/schema';
import { readSession } from './session';

export const ROLE_ADMIN = 'admin';
export const ROLE_SUPERVISOR = 'supervisor';
export const ROLE_AGENT = 'agent';

export async function getCurrentUser(): Promise<User | null> {
  const session = await readSession();
  if (!session) return null;

  const rows = await getDb().select().from(users).where(eq(users.id, session.userId)).limit(1);
  return rows[0] ?? null;
}

/** Admins and supervisors see every team; agents only their own. */
export function canSeeAllTeams(user: Pick<User, 'role'>): boolean {
  return user.role === ROLE_ADMIN || user.role === ROLE_SUPERVISOR;
}

export function canAccessTeam(user: Pick<User, 'role' | 'teamId'>, teamId: string): boolean {
  return canSeeAllTeams(user) || user.teamId === teamId;
}

/** Team isolation (BRIEF business rule 11 / AC #5). */
export function canViewConversation(
  user: Pick<User, 'role' | 'teamId'>,
  conversation: Pick<Conversation, 'teamId'>,
): boolean {
  return canAccessTeam(user, conversation.teamId);
}
