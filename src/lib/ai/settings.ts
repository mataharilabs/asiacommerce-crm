import 'server-only';

import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { aiProviders, appSettings } from '@/db/schema';
import { decryptJson, encryptJson } from '@/lib/crypto';
import { PROVIDER_META, getProvider, type ProviderName } from './providers';

const PROVIDERS: ProviderName[] = ['anthropic', 'openai', 'google'];

export type ProviderConfigView = {
  provider: ProviderName;
  label: string;
  enabled: boolean;
  hasKey: boolean;
  chatModel: string;
  embeddingModel: string;
  supportsEmbedding: boolean;
};

/** Safe view for the UI — never returns the API key. */
export async function listProviderConfigs(): Promise<ProviderConfigView[]> {
  const rows = await getDb().select().from(aiProviders);
  const byName = new Map(rows.map((r) => [r.provider, r]));
  return PROVIDERS.map((p) => {
    const row = byName.get(p);
    const meta = PROVIDER_META[p];
    return {
      provider: p,
      label: meta.label,
      enabled: row?.enabled ?? false,
      hasKey: Boolean(row?.apiKey),
      chatModel: row?.chatModel ?? meta.defaultChatModel,
      embeddingModel: row?.embeddingModel ?? meta.defaultEmbeddingModel,
      supportsEmbedding: meta.embeds,
    };
  });
}

export type ProviderUpsert = {
  apiKey?: string; // omitted/empty = keep existing
  enabled?: boolean;
  chatModel?: string;
  embeddingModel?: string;
};

export async function upsertProvider(provider: ProviderName, input: ProviderUpsert): Promise<void> {
  const db = getDb();
  const now = new Date();
  const existing = (await db.select().from(aiProviders).where(eq(aiProviders.provider, provider)).limit(1))[0];

  const apiKey =
    input.apiKey && input.apiKey.trim()
      ? encryptJson(input.apiKey.trim())
      : (existing?.apiKey ?? null);

  const values = {
    apiKey,
    enabled: input.enabled ?? existing?.enabled ?? false,
    chatModel: input.chatModel ?? existing?.chatModel ?? PROVIDER_META[provider].defaultChatModel,
    embeddingModel: input.embeddingModel ?? existing?.embeddingModel ?? PROVIDER_META[provider].defaultEmbeddingModel,
    updatedAt: now,
  };

  if (existing) {
    await db.update(aiProviders).set(values).where(eq(aiProviders.id, existing.id));
  } else {
    await db.insert(aiProviders).values({ id: ulid(), provider, createdAt: now, ...values });
  }
}

async function decryptedKey(provider: ProviderName): Promise<string | null> {
  const row = (await getDb().select().from(aiProviders).where(eq(aiProviders.provider, provider)).limit(1))[0];
  if (!row?.apiKey) return null;
  try {
    return decryptJson<string>(row.apiKey);
  } catch {
    return null;
  }
}

export async function testProvider(provider: ProviderName): Promise<{ ok: boolean; error?: string }> {
  const key = await decryptedKey(provider);
  if (!key) return { ok: false, error: 'API key belum diisi.' };
  const row = (await getDb().select().from(aiProviders).where(eq(aiProviders.provider, provider)).limit(1))[0];
  return getProvider(provider, key).test(row?.chatModel ?? undefined);
}

export async function getSetting(key: string): Promise<string | null> {
  const row = (await getDb().select().from(appSettings).where(eq(appSettings.key, key)).limit(1))[0];
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = getDb();
  const now = new Date();
  const existing = (await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1))[0];
  if (existing) {
    await db.update(appSettings).set({ value, updatedAt: now }).where(eq(appSettings.key, key));
  } else {
    await db.insert(appSettings).values({ key, value, updatedAt: now });
  }
}

export async function getDefaults(): Promise<{ chatProvider: string | null; embeddingProvider: string | null }> {
  const [chatProvider, embeddingProvider] = await Promise.all([
    getSetting('default_chat_provider'),
    getSetting('default_embedding_provider'),
  ]);
  return { chatProvider, embeddingProvider };
}

/** Resolve the configured provider+key for server use (Slice 2/3). */
export async function resolveProvider(provider: ProviderName) {
  const key = await decryptedKey(provider);
  if (!key) throw new Error(`Provider ${provider} belum dikonfigurasi.`);
  const row = (await getDb().select().from(aiProviders).where(eq(aiProviders.provider, provider)).limit(1))[0];
  return {
    client: getProvider(provider, key),
    chatModel: row?.chatModel ?? PROVIDER_META[provider].defaultChatModel,
    embeddingModel: row?.embeddingModel ?? PROVIDER_META[provider].defaultEmbeddingModel,
  };
}
