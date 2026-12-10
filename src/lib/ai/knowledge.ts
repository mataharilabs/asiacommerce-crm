import 'server-only';

import { and, desc, eq, sql } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { aiKnowledge, aiKnowledgeChunks, type AiKnowledge } from '@/db/schema';
import { EMBEDDING_DIM, type ProviderName } from './providers';
import { getDefaults, resolveProvider } from './settings';

const CHUNK_CHARS = 800;
const CHUNK_OVERLAP = 120;

/** Embed a batch of texts → one vector each. Injectable for tests. */
export type Embedder = (texts: string[]) => Promise<number[][]>;

/**
 * Split text into ~CHUNK_CHARS windows with a small overlap, breaking on
 * paragraph/space boundaries so chunks stay readable. Pure — unit-testable.
 */
export function chunkText(text: string, size = CHUNK_CHARS, overlap = CHUNK_OVERLAP): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + size, clean.length);
    if (end < clean.length) {
      // Prefer to break at the last newline/space within the window.
      const slice = clean.slice(start, end);
      const brk = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf(' '));
      if (brk > size * 0.5) end = start + brk;
    }
    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

/** Resolve the app-wide default embedding provider into an Embedder. */
export async function resolveDefaultEmbedder(): Promise<Embedder> {
  const { embeddingProvider } = await getDefaults();
  if (!embeddingProvider) {
    throw new Error('Belum ada provider embedding default. Set di Settings AI (OpenAI atau Gemini).');
  }
  const resolved = await resolveProvider(embeddingProvider as ProviderName);
  const model = resolved.embeddingModel;
  if (!model) throw new Error('Model embedding belum diset untuk provider default.');
  return (texts: string[]) => resolved.client.embed(texts, model);
}

function toVectorParam(vec: number[]): string {
  return `[${vec.join(',')}]`;
}

/**
 * Store a knowledge entry: persist the source, chunk it, embed each chunk, and
 * save the vectors. `embed` defaults to the app's configured embedding provider;
 * tests inject a fake. Returns the entry + chunk count.
 */
export async function addKnowledge(
  teamId: string,
  title: string,
  content: string,
  embed?: Embedder,
): Promise<{ id: string; chunks: number }> {
  const pieces = chunkText(content);
  if (pieces.length === 0) throw new Error('Isi knowledge kosong.');

  const embedder = embed ?? (await resolveDefaultEmbedder());
  const vectors = await embedder(pieces);
  if (vectors.length !== pieces.length) {
    throw new Error('Jumlah embedding tidak cocok dengan jumlah chunk.');
  }
  for (const v of vectors) {
    if (!Array.isArray(v) || v.length !== EMBEDDING_DIM) {
      throw new Error(`Embedding harus ${EMBEDDING_DIM} dimensi (dapat ${v?.length}).`);
    }
  }

  const db = getDb();
  const now = new Date();
  const id = ulid();
  await db.insert(aiKnowledge).values({ id, teamId, title, content, createdAt: now, updatedAt: now });
  await db.insert(aiKnowledgeChunks).values(
    pieces.map((piece, i) => ({
      id: ulid(),
      knowledgeId: id,
      teamId,
      content: piece,
      embedding: vectors[i],
      createdAt: now,
    })),
  );
  return { id, chunks: pieces.length };
}

export type KnowledgeView = { id: string; title: string; chunks: number; createdAt: string | null };

export async function listKnowledge(teamId: string): Promise<KnowledgeView[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(aiKnowledge)
    .where(eq(aiKnowledge.teamId, teamId))
    .orderBy(desc(aiKnowledge.createdAt));
  const counts = await db
    .select({ knowledgeId: aiKnowledgeChunks.knowledgeId, n: sql<number>`count(*)::int` })
    .from(aiKnowledgeChunks)
    .where(eq(aiKnowledgeChunks.teamId, teamId))
    .groupBy(aiKnowledgeChunks.knowledgeId);
  const byId = new Map(counts.map((c) => [c.knowledgeId, c.n]));
  return rows.map((r: AiKnowledge) => ({
    id: r.id,
    title: r.title,
    chunks: byId.get(r.id) ?? 0,
    createdAt: r.createdAt ? r.createdAt.toISOString() : null,
  }));
}

export async function deleteKnowledge(teamId: string, id: string): Promise<void> {
  const db = getDb();
  await db
    .delete(aiKnowledgeChunks)
    .where(and(eq(aiKnowledgeChunks.knowledgeId, id), eq(aiKnowledgeChunks.teamId, teamId)));
  await db.delete(aiKnowledge).where(and(eq(aiKnowledge.id, id), eq(aiKnowledge.teamId, teamId)));
}

export type RetrievedChunk = { content: string; distance: number };

/** Top-k nearest chunks for a team by cosine distance (pgvector `<=>`). */
export async function retrieveChunks(
  teamId: string,
  queryEmbedding: number[],
  k = 5,
): Promise<RetrievedChunk[]> {
  const param = toVectorParam(queryEmbedding);
  const rows = await getDb()
    .select({
      content: aiKnowledgeChunks.content,
      distance: sql<number>`embedding <=> ${param}::vector`,
    })
    .from(aiKnowledgeChunks)
    .where(eq(aiKnowledgeChunks.teamId, teamId))
    .orderBy(sql`embedding <=> ${param}::vector`)
    .limit(k);
  return rows.map((r) => ({ content: r.content, distance: Number(r.distance) }));
}
