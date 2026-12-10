import 'server-only';

/** pgvector column is vector(1536); embedding models must output 1536 dims. */
export const EMBEDDING_DIM = 1536;

export type ProviderName = 'anthropic' | 'openai' | 'google';

export type ChatMsg = { role: 'user' | 'assistant'; content: string };
export type ChatOpts = { model: string; system?: string; messages: ChatMsg[]; maxTokens?: number };

export interface AiProvider {
  chat(opts: ChatOpts): Promise<{ text: string }>;
  embed(texts: string[], model: string): Promise<number[][]>;
  test(model?: string): Promise<{ ok: boolean; error?: string }>;
}

export const PROVIDER_META: Record<
  ProviderName,
  { label: string; defaultChatModel: string; defaultEmbeddingModel: string; embeds: boolean }
> = {
  anthropic: { label: 'Claude (Anthropic)', defaultChatModel: 'claude-opus-4-8', defaultEmbeddingModel: '', embeds: false },
  openai: { label: 'OpenAI', defaultChatModel: 'gpt-4o-mini', defaultEmbeddingModel: 'text-embedding-3-small', embeds: true },
  google: { label: 'Google Gemini', defaultChatModel: 'gemini-2.0-flash', defaultEmbeddingModel: 'gemini-embedding-001', embeds: true },
};

function asError(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

class AnthropicProvider implements AiProvider {
  constructor(private key: string) {}
  async chat({ model, system, messages, maxTokens = 1024 }: ChatOpts) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': this.key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text().catch(() => '')}`);
    const j = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
    return { text: (j.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('') };
  }
  async embed(): Promise<number[][]> {
    throw new Error('Anthropic tidak menyediakan embeddings; pakai OpenAI untuk embedding.');
  }
  async test(model?: string) {
    try {
      await this.chat({ model: model || PROVIDER_META.anthropic.defaultChatModel, messages: [{ role: 'user', content: 'ping' }], maxTokens: 1 });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: asError(e) };
    }
  }
}

class OpenAiProvider implements AiProvider {
  constructor(private key: string) {}
  async chat({ model, system, messages, maxTokens = 1024 }: ChatOpts) {
    const msgs = system ? [{ role: 'system', content: system }, ...messages] : messages;
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages: msgs, max_tokens: maxTokens }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text().catch(() => '')}`);
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return { text: j.choices?.[0]?.message?.content ?? '' };
  }
  async embed(texts: string[], model: string): Promise<number[][]> {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, input: texts }),
    });
    if (!res.ok) throw new Error(`OpenAI embed ${res.status}: ${await res.text().catch(() => '')}`);
    const j = (await res.json()) as { data?: Array<{ embedding: number[] }> };
    return (j.data ?? []).map((d) => d.embedding);
  }
  async test() {
    try {
      const res = await fetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${this.key}` } });
      return res.ok ? { ok: true } : { ok: false, error: `OpenAI ${res.status}` };
    } catch (e) {
      return { ok: false, error: asError(e) };
    }
  }
}

class GoogleProvider implements AiProvider {
  constructor(private key: string) {}
  private base = 'https://generativelanguage.googleapis.com/v1beta';
  async chat({ model, system, messages }: ChatOpts) {
    const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const body: Record<string, unknown> = { contents };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    const res = await fetch(`${this.base}/models/${model}:generateContent?key=${this.key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text().catch(() => '')}`);
    const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    return { text: (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('') };
  }
  async embed(texts: string[], model: string): Promise<number[][]> {
    const out: number[][] = [];
    for (const text of texts) {
      const res = await fetch(`${this.base}/models/${model}:embedContent?key=${this.key}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // Pin 1536 dims; gemini-embedding-001 defaults to 3072 which won't fit vector(1536).
        body: JSON.stringify({ content: { parts: [{ text }] }, outputDimensionality: EMBEDDING_DIM }),
      });
      if (!res.ok) throw new Error(`Gemini embed ${res.status}: ${await res.text().catch(() => '')}`);
      const j = (await res.json()) as { embedding?: { values: number[] } };
      out.push(j.embedding?.values ?? []);
    }
    return out;
  }
  async test() {
    try {
      const res = await fetch(`${this.base}/models?key=${this.key}`);
      return res.ok ? { ok: true } : { ok: false, error: `Gemini ${res.status}` };
    } catch (e) {
      return { ok: false, error: asError(e) };
    }
  }
}

export function getProvider(name: ProviderName, apiKey: string): AiProvider {
  switch (name) {
    case 'anthropic':
      return new AnthropicProvider(apiKey);
    case 'openai':
      return new OpenAiProvider(apiKey);
    case 'google':
      return new GoogleProvider(apiKey);
    default:
      throw new Error(`Unknown provider: ${name}`);
  }
}
