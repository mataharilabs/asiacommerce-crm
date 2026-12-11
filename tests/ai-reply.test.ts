import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { buildSystemPrompt, detectWantsHuman } from '@/lib/ai/reply';
import { getPendingDraft, setDraftStatus, upsertPendingDraft } from '@/lib/ai/drafts';

describe('AI reply helpers (Fase 1b slice 3a)', () => {
  it('builds a system prompt from persona + knowledge context', () => {
    const withCtx = buildSystemPrompt('Kamu CS ramah.', '[1] Ongkir Surabaya 20rb.');
    expect(withCtx).toContain('Kamu CS ramah.');
    expect(withCtx).toContain('Ongkir Surabaya');
    const noCtx = buildSystemPrompt(null, '');
    expect(noCtx).toContain('AsiaCommerce'); // falls back to default persona
    expect(noCtx).toContain('agen manusia'); // nudges handoff when ungrounded
  });

  it('detects explicit requests for a human', () => {
    expect(detectWantsHuman('tolong sambungkan ke agen manusia')).toBe(true);
    expect(detectWantsHuman('mau bicara dengan cs dong')).toBe(true);
    expect(detectWantsHuman('jangan bot')).toBe(true);
    expect(detectWantsHuman('berapa harga produk ini?')).toBe(false);
  });
});

describe('AI drafts (Fase 1b slice 3a)', () => {
  it('keeps a single pending draft per conversation and can discard it', async () => {
    const conv = ulid();
    const team = ulid();
    await upsertPendingDraft(conv, team, 'draf pertama', 'auto');
    await upsertPendingDraft(conv, team, 'draf kedua', 'manual');

    const pending = await getPendingDraft(conv);
    expect(pending?.body).toBe('draf kedua'); // replaced, not duplicated
    expect(pending?.source).toBe('manual');

    await setDraftStatus(pending!.id, 'discarded');
    expect(await getPendingDraft(conv)).toBeUndefined();
  });
});
