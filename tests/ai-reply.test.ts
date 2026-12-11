import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { buildSystemPrompt, detectWantsHuman } from '@/lib/ai/reply';
import { getPendingDraft, setDraftStatus, upsertPendingDraft } from '@/lib/ai/drafts';
import { isHandoff, shouldAutoRun } from '@/lib/ai/run-reply';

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

describe('AI auto-run gate + handoff (Fase 1b slice 3b)', () => {
  const on = { mode: 'draft', autoRun: true };

  it('runs only when enabled, unassigned, and there is text', () => {
    expect(shouldAutoRun(on, null, 'halo')).toBe(true);
    expect(shouldAutoRun(on, 'agent-1', 'halo')).toBe(false); // a human owns it
    expect(shouldAutoRun(on, null, '   ')).toBe(false); // no text
    expect(shouldAutoRun(null, null, 'halo')).toBe(false); // no agent
    expect(shouldAutoRun({ mode: 'off', autoRun: true }, null, 'halo')).toBe(false);
    expect(shouldAutoRun({ mode: 'auto', autoRun: false }, null, 'halo')).toBe(false); // auto-run off
  });

  it('hands off when ungrounded or the customer asks for a human', () => {
    expect(isHandoff({ grounded: true, wantsHuman: false })).toBe(false);
    expect(isHandoff({ grounded: false, wantsHuman: false })).toBe(true);
    expect(isHandoff({ grounded: true, wantsHuman: true })).toBe(true);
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
