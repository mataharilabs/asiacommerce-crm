import { beforeAll, describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contacts, labels } from '@/db/schema';
import { addContactLabel, getContactLabels, removeContactLabel } from '@/lib/labels';

const run = ulid().slice(-8).toLowerCase();
const contactId = ulid();
const labelId = ulid();

beforeAll(async () => {
  const db = getDb();
  const now = new Date();
  await db.insert(contacts).values({ id: contactId, name: `L ${run}`, phoneE164: `+62${ulid().slice(-9)}`, createdAt: now, updatedAt: now });
  await db.insert(labels).values({ id: labelId, name: `VIP ${run}`, color: '#a855f7', createdAt: now, updatedAt: now });
});

describe('contact labels', () => {
  it('adds a label (idempotently) and lists it', async () => {
    await addContactLabel(contactId, labelId);
    await addContactLabel(contactId, labelId); // duplicate is a no-op
    const list = await getContactLabels(contactId);
    expect(list.filter((l) => l.id === labelId).length).toBe(1);
  });

  it('removes a label', async () => {
    await removeContactLabel(contactId, labelId);
    const list = await getContactLabels(contactId);
    expect(list.some((l) => l.id === labelId)).toBe(false);
  });
});
