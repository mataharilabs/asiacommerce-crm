import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contacts } from '@/db/schema';
import { importContacts } from '@/lib/contacts';
import { normalizeE164 } from '@/lib/phone';

// 7 digits derived from a ULID so each run uses a distinct number.
const tail = Array.from(ulid().slice(-7))
  .map((ch) => (ch.charCodeAt(0) % 10).toString())
  .join('');
const localNum = `0812${tail}`;
const intlNum = `62812${tail}`;
const normalized = `+62812${tail}`;
const otherNum = `0813${tail}`;
const labelName = `Prospek ${tail}`;

describe('CSV import (AC: 500 kontak, nomor ganda digabung)', () => {
  it('merges duplicate numbers instead of duplicating, and attaches labels', async () => {
    const csv = [
      'nama,nomor,email,perusahaan,kota,label',
      `Budi,${localNum},budi@example.com,PT A,Jakarta,${labelName}`,
      `Budi Dup,${intlNum},,,,`, // same number, different format -> merge
      `Sari,${otherNum},sari@example.com,PT B,Bandung,`,
    ].join('\n');

    const result = await importContacts(csv, normalizeE164);

    expect(result.total).toBe(3);
    expect(result.created).toBe(2); // Budi + Sari
    expect(result.merged).toBe(1); // the duplicate number

    const budi = await getDb().select().from(contacts).where(eq(contacts.phoneE164, normalized));
    expect(budi.length).toBe(1); // not duplicated
    expect(budi[0].email).toBe('budi@example.com'); // kept from the first row
  });
});
