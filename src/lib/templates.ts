import 'server-only';

import { and, eq, isNull, or } from 'drizzle-orm';
import { getDb } from '@/db';
import { templates } from '@/db/schema';
import { canSeeAllTeams } from '@/lib/auth';
import type { User } from '@/db/schema';

/** Fill `{{nama}}`, `{{agen}}`, … from vars; unknown placeholders are kept. */
export function applyTemplate(body: string, vars: Record<string, string>): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key: string) =>
    key in vars ? vars[key] : `{{${key}}}`,
  );
}

export type QuickReply = {
  id: string;
  shortcut: string | null;
  title: string;
  body: string;
};

export async function listQuickReplies(user: Pick<User, 'role' | 'teamId'>): Promise<QuickReply[]> {
  const db = getDb();
  const base = eq(templates.kind, 'quick_reply');
  const where = canSeeAllTeams(user)
    ? base
    : and(base, or(isNull(templates.teamId), eq(templates.teamId, user.teamId ?? '')));

  const rows = await db
    .select({ id: templates.id, shortcut: templates.shortcut, title: templates.title, body: templates.body })
    .from(templates)
    .where(where);

  return rows;
}
