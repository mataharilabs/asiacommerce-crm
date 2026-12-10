import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { getAgentViewsForTeams, upsertAgent } from '@/lib/ai/agents';
import {
  addKnowledge,
  chunkText,
  deleteKnowledge,
  listKnowledge,
  retrieveChunks,
  type Embedder,
} from '@/lib/ai/knowledge';
import { EMBEDDING_DIM } from '@/lib/ai/providers';

// Deterministic fake embedder: each known text maps to a distinct unit vector so
// cosine distance is predictable (identical → 0, orthogonal → 1). Never zero.
function unit(i: number): number[] {
  const v = new Array(EMBEDDING_DIM).fill(0);
  v[i % EMBEDDING_DIM] = 1;
  return v;
}
const INDEX: Record<string, number> = { 'alpha apple': 1, 'beta banana': 5 };
const fakeEmbed: Embedder = (texts) => Promise.resolve(texts.map((t) => unit(INDEX[t.trim()] ?? 0)));

describe('AI knowledge chunking (pure)', () => {
  it('returns one chunk for short text and multiple for long text', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('hello world')).toEqual(['hello world']);
    const long = 'a '.repeat(1200).trim(); // ~2400 chars
    const chunks = chunkText(long);
    expect(chunks.length).toBeGreaterThan(1);
  });
});

describe('AI agent config (Fase 1b slice 2)', () => {
  it('upserts one agent per team and preserves fields on partial update', async () => {
    const team = ulid();
    await upsertAgent(team, { name: 'Sari', persona: 'Ramah', mode: 'draft' });
    let view = (await getAgentViewsForTeams([team]))[0];
    expect(view.configured).toBe(true);
    expect(view.name).toBe('Sari');
    expect(view.mode).toBe('draft');

    // Partial update keeps persona, changes mode.
    await upsertAgent(team, { mode: 'auto' });
    view = (await getAgentViewsForTeams([team]))[0];
    expect(view.mode).toBe('auto');
    expect(view.persona).toBe('Ramah');
  });

  it('returns a default (unconfigured) view for teams without an agent', async () => {
    const view = (await getAgentViewsForTeams([ulid()]))[0];
    expect(view.configured).toBe(false);
    expect(view.mode).toBe('off');
  });
});

describe('AI knowledge base (Fase 1b slice 2)', () => {
  it('stores chunks, lists with counts, retrieves nearest, and deletes', async () => {
    const team = 'test-team-knowledge';
    const a = await addKnowledge(team, 'A', 'alpha apple', fakeEmbed);
    await addKnowledge(team, 'B', 'beta banana', fakeEmbed);
    expect(a.chunks).toBe(1);

    const entries = await listKnowledge(team);
    expect(entries.length).toBe(2);
    expect(entries.every((e) => e.chunks === 1)).toBe(true);

    // Nearest to the 'alpha apple' vector is its own chunk (distance ~0).
    const near = await retrieveChunks(team, unit(1), 1);
    expect(near[0].content).toBe('alpha apple');
    expect(near[0].distance).toBeLessThan(0.0001);

    await deleteKnowledge(team, a.id);
    const after = await listKnowledge(team);
    expect(after.find((e) => e.id === a.id)).toBeUndefined();
  });

  it('rejects embeddings with the wrong dimension', async () => {
    const badEmbed: Embedder = (texts) => Promise.resolve(texts.map(() => [1, 2, 3]));
    await expect(addKnowledge('test-team-knowledge', 'bad', 'oops', badEmbed)).rejects.toThrow(/dimensi/);
  });
});
