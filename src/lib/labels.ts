import 'server-only';

import { and, asc, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contactLabel, labels } from '@/db/schema';

export async function listLabels() {
  return getDb()
    .select({ id: labels.id, name: labels.name, color: labels.color })
    .from(labels)
    .orderBy(asc(labels.name));
}

export async function getContactLabels(contactId: string) {
  return getDb()
    .select({ id: labels.id, name: labels.name, color: labels.color })
    .from(contactLabel)
    .innerJoin(labels, eq(labels.id, contactLabel.labelId))
    .where(eq(contactLabel.contactId, contactId));
}

export async function addContactLabel(contactId: string, labelId: string): Promise<void> {
  const db = getDb();
  const existing = (
    await db
      .select({ id: contactLabel.id })
      .from(contactLabel)
      .where(and(eq(contactLabel.contactId, contactId), eq(contactLabel.labelId, labelId)))
      .limit(1)
  )[0];
  if (existing) return;
  const now = new Date();
  await db.insert(contactLabel).values({ id: ulid(), contactId, labelId, createdAt: now, updatedAt: now });
}

export async function removeContactLabel(contactId: string, labelId: string): Promise<void> {
  await getDb()
    .delete(contactLabel)
    .where(and(eq(contactLabel.contactId, contactId), eq(contactLabel.labelId, labelId)));
}
