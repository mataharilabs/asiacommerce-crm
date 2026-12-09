import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import {
  createTemplate,
  deleteTemplate,
  incrementTemplateUsage,
  listQuickReplies,
  updateTemplate,
} from '@/lib/templates';

const admin = { role: 'admin', teamId: null };
const run = ulid().slice(-8).toLowerCase();

async function find(id: string) {
  return (await listQuickReplies(admin)).find((t) => t.id === id);
}

describe('quick reply CRUD (Fase 1a Templates)', () => {
  it('creates, lists, updates usage, edits, and deletes', async () => {
    const { id } = await createTemplate({ shortcut: `/salam${run}`, title: `Salam ${run}`, body: 'Halo {{nama}}' });

    const created = await find(id);
    expect(created?.shortcut).toBe(`/salam${run}`);
    expect(created?.usageCount).toBe(0);

    await incrementTemplateUsage(id);
    expect((await find(id))?.usageCount).toBe(1);

    await updateTemplate(id, { shortcut: `/salam${run}`, title: `Salam diedit ${run}`, body: 'Halo {{nama}}, saya {{agen}}' });
    expect((await find(id))?.title).toBe(`Salam diedit ${run}`);

    await deleteTemplate(id);
    expect(await find(id)).toBeUndefined();
  });
});
