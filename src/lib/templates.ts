import 'server-only';

import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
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
  teamId: string | null;
  usageCount: number;
};

export async function listQuickReplies(user: Pick<User, 'role' | 'teamId'>): Promise<QuickReply[]> {
  const db = getDb();
  const base = eq(templates.kind, 'quick_reply');
  const where = canSeeAllTeams(user)
    ? base
    : and(base, or(isNull(templates.teamId), eq(templates.teamId, user.teamId ?? '')));

  return db
    .select({
      id: templates.id,
      shortcut: templates.shortcut,
      title: templates.title,
      body: templates.body,
      teamId: templates.teamId,
      usageCount: templates.usageCount,
    })
    .from(templates)
    .where(where)
    .orderBy(asc(templates.shortcut));
}

export type TemplateInput = {
  shortcut?: string | null;
  title: string;
  body: string;
  teamId?: string | null;
};

export async function createTemplate(data: TemplateInput): Promise<{ id: string }> {
  const id = ulid();
  const now = new Date();
  await getDb().insert(templates).values({
    id,
    kind: 'quick_reply',
    shortcut: data.shortcut ?? null,
    title: data.title,
    body: data.body,
    teamId: data.teamId ?? null,
    language: 'id',
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  });
  return { id };
}

export async function updateTemplate(id: string, data: TemplateInput): Promise<void> {
  await getDb()
    .update(templates)
    .set({
      shortcut: data.shortcut ?? null,
      title: data.title,
      body: data.body,
      teamId: data.teamId ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(templates.id, id), eq(templates.kind, 'quick_reply')));
}

export async function deleteTemplate(id: string): Promise<void> {
  await getDb().delete(templates).where(eq(templates.id, id));
}

export async function incrementTemplateUsage(id: string): Promise<void> {
  await getDb()
    .update(templates)
    .set({ usageCount: sql`${templates.usageCount} + 1`, updatedAt: new Date() })
    .where(eq(templates.id, id));
}
