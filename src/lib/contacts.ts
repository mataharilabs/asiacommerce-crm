import 'server-only';

import { and, asc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contactLabel, contacts, labels } from '@/db/schema';
import { parseCsv, toCsv } from '@/lib/csv';
import { addContactLabel } from '@/lib/labels';

export type ContactFilters = { q?: string; labelId?: string; ownerId?: string };

export async function listContacts(opts: ContactFilters = {}) {
  const db = getDb();
  const where: SQL[] = [];

  if (opts.q) {
    const like = `%${opts.q}%`;
    where.push(
      or(
        ilike(contacts.name, like),
        ilike(contacts.phoneE164, like),
        ilike(contacts.email, like),
        ilike(contacts.company, like),
      )!,
    );
  }
  if (opts.ownerId) where.push(eq(contacts.ownerId, opts.ownerId));
  if (opts.labelId) {
    where.push(
      sql`exists (select 1 from contact_label cl where cl.contact_id = ${contacts.id} and cl.label_id = ${opts.labelId})`,
    );
  }

  const labelNames = sql<
    string | null
  >`(select string_agg(l.name, ', ') from contact_label cl join labels l on l.id = cl.label_id where cl.contact_id = ${contacts.id})`;

  return db
    .select({
      id: contacts.id,
      name: contacts.name,
      phoneE164: contacts.phoneE164,
      email: contacts.email,
      company: contacts.company,
      city: contacts.city,
      ownerId: contacts.ownerId,
      labelNames,
    })
    .from(contacts)
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(contacts.name))
    .limit(1000);
}

export async function getContact(id: string) {
  const db = getDb();
  const contact = (await db.select().from(contacts).where(eq(contacts.id, id)).limit(1))[0];
  if (!contact) return null;
  const contactLabels = await db
    .select({ id: labels.id, name: labels.name, color: labels.color })
    .from(contactLabel)
    .innerJoin(labels, eq(labels.id, contactLabel.labelId))
    .where(eq(contactLabel.contactId, id));
  return { ...contact, labels: contactLabels };
}

export type ContactInput = {
  name?: string | null;
  phoneE164?: string | null;
  email?: string | null;
  company?: string | null;
  city?: string | null;
  interest?: string | null;
};

export async function createContact(data: ContactInput): Promise<{ id: string }> {
  const id = ulid();
  const now = new Date();
  await getDb().insert(contacts).values({ id, ...data, createdAt: now, updatedAt: now });
  return { id };
}

export async function updateContact(id: string, data: ContactInput): Promise<void> {
  await getDb().update(contacts).set({ ...data, updatedAt: new Date() }).where(eq(contacts.id, id));
}

async function resolveLabelId(name: string): Promise<string> {
  const db = getDb();
  const trimmed = name.trim();
  const existing = (await db.select({ id: labels.id }).from(labels).where(eq(labels.name, trimmed)).limit(1))[0];
  if (existing) return existing.id;
  const id = ulid();
  const now = new Date();
  await db.insert(labels).values({ id, name: trimmed, color: '#64748b', createdAt: now, updatedAt: now });
  return id;
}

export type ImportResult = { total: number; created: number; merged: number };

/**
 * CSV import (columns: nama, nomor, email, perusahaan, kota, label). Contacts are
 * matched by normalized E.164 — a duplicate number is MERGED into the existing
 * contact, never duplicated (AC). `normalize` is injected so the server passes
 * the shared E.164 normalizer without this module importing server-only phone
 * utilities into tests.
 */
export async function importContacts(
  csvText: string,
  normalize: (raw: string) => string,
): Promise<ImportResult> {
  const rows = parseCsv(csvText);
  if (rows.length === 0) return { total: 0, created: 0, merged: 0 };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (names: string[]) => header.findIndex((h) => names.includes(h));
  const idx = {
    name: col(['nama', 'name']),
    phone: col(['nomor', 'phone', 'phone_e164', 'no', 'telepon']),
    email: col(['email']),
    company: col(['perusahaan', 'company']),
    city: col(['kota', 'city']),
    label: col(['label', 'labels']),
  };

  const db = getDb();
  let created = 0;
  let merged = 0;
  let total = 0;

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const get = (i: number) => (i >= 0 && i < cells.length ? cells[i].trim() : '');
    const phone = normalize(get(idx.phone));
    if (!phone) continue;
    total++;

    const fields = {
      name: get(idx.name) || null,
      email: get(idx.email) || null,
      company: get(idx.company) || null,
      city: get(idx.city) || null,
    };

    const existing = (
      await db.select().from(contacts).where(eq(contacts.phoneE164, phone)).limit(1)
    )[0];

    let contactId: string;
    const now = new Date();
    if (existing) {
      merged++;
      contactId = existing.id;
      // Fill only the fields that are currently empty (merge, don't clobber).
      await db
        .update(contacts)
        .set({
          name: existing.name ?? fields.name,
          email: existing.email ?? fields.email,
          company: existing.company ?? fields.company,
          city: existing.city ?? fields.city,
          updatedAt: now,
        })
        .where(eq(contacts.id, contactId));
    } else {
      created++;
      contactId = ulid();
      await db.insert(contacts).values({ id: contactId, phoneE164: phone, ...fields, createdAt: now, updatedAt: now });
    }

    const labelCell = get(idx.label);
    if (labelCell) {
      for (const labelName of labelCell.split(/[;|]/).map((x) => x.trim()).filter(Boolean)) {
        const labelId = await resolveLabelId(labelName);
        await addContactLabel(contactId, labelId);
      }
    }
  }

  return { total, created, merged };
}

export async function exportContactsCsv(): Promise<string> {
  const rows = await listContacts();
  const out: Array<Array<string | null>> = [['nama', 'nomor', 'email', 'perusahaan', 'kota', 'label']];
  for (const c of rows) {
    out.push([c.name, c.phoneE164, c.email, c.company, c.city, c.labelNames]);
  }
  return toCsv(out);
}
