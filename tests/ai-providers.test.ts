import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { aiProviders } from '@/db/schema';
import { getDefaults, listProviderConfigs, setSetting, upsertProvider } from '@/lib/ai/settings';

describe('AI provider settings (Fase 1b slice 1)', () => {
  it('stores the key encrypted, never leaks it, and preserves it on key-less update', async () => {
    await upsertProvider('openai', { apiKey: 'sk-secret-123', enabled: true, chatModel: 'gpt-4o-mini' });

    // Key is encrypted at rest (not the plaintext).
    const row = (await getDb().select().from(aiProviders).where(eq(aiProviders.provider, 'openai')).limit(1))[0];
    expect(row.apiKey).toBeTruthy();
    expect(row.apiKey).not.toContain('sk-secret-123');

    // The safe view exposes hasKey, not the key itself.
    let view = (await listProviderConfigs()).find((p) => p.provider === 'openai')!;
    expect(view.enabled).toBe(true);
    expect(view.hasKey).toBe(true);
    expect(view.chatModel).toBe('gpt-4o-mini');
    expect(Object.keys(view)).not.toContain('apiKey');

    // Updating without a key keeps the existing key.
    await upsertProvider('openai', { enabled: false });
    view = (await listProviderConfigs()).find((p) => p.provider === 'openai')!;
    expect(view.hasKey).toBe(true);
    expect(view.enabled).toBe(false);
  });

  it('round-trips default provider settings', async () => {
    await setSetting('default_chat_provider', 'anthropic');
    const d = await getDefaults();
    expect(d.chatProvider).toBe('anthropic');
  });
});
