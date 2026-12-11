import 'server-only';

import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { messages } from '@/db/schema';
import { getAgentForTeam, resolveAgentChat } from './agents';
import { resolveDefaultEmbedder } from './knowledge';
import { retrieveChunks } from './knowledge';
import type { ChatMsg } from './providers';

const HISTORY_LIMIT = 10;
const RETRIEVE_K = 5;
// pgvector cosine distance ∈ [0,2]; treat a close chunk as grounding the answer.
const GROUNDED_MAX_DISTANCE = 0.45;

export type ReplyResult = {
  body: string;
  grounded: boolean; // at least one knowledge chunk was a close match
  chunks: number; // how many chunks were retrieved
  wantsHuman: boolean; // customer explicitly asked for a human
};

const HUMAN_PATTERNS = /\b(bicara|ngobrol|hubungi|sambung(?:kan)?|minta|mau|ingin)\b.*\b(manusia|orang|agen|admin|cs|customer service|operator)\b|manusia saja|bukan bot|jangan bot/i;

/** True when the customer explicitly asks to talk to a human (handoff signal). */
export function detectWantsHuman(text: string): boolean {
  return HUMAN_PATTERNS.test(text);
}

export function buildSystemPrompt(persona: string | null, context: string): string {
  const base =
    persona?.trim() ||
    'Kamu asisten customer service AsiaCommerce yang ramah dan membantu. Jawab singkat, jelas, dalam Bahasa Indonesia.';
  const grounding = context
    ? `\n\nGunakan informasi berikut untuk menjawab. Jika jawaban tidak ada di informasi ini, katakan terus terang kamu belum tahu dan akan menghubungkan ke agen manusia.\n\n--- Basis pengetahuan ---\n${context}\n--- Akhir ---`
    : '\n\nKamu belum punya basis pengetahuan khusus; jawab dari instruksi di atas dan jika tidak yakin, sarankan menghubungkan ke agen manusia.';
  return base + grounding;
}

/** Core generation: given recent history + latest customer text for a team. */
export async function generateReplyForTeam(
  teamId: string,
  history: ChatMsg[],
  latestUserText: string,
): Promise<ReplyResult> {
  const agent = await getAgentForTeam(teamId);
  if (!agent || agent.mode === 'off') {
    throw new Error('AI agent nonaktif untuk tim ini.');
  }
  const { client, model } = await resolveAgentChat(agent);

  let chunks: { content: string; distance: number }[] = [];
  try {
    const embedder = await resolveDefaultEmbedder();
    const [queryVec] = await embedder([latestUserText]);
    chunks = await retrieveChunks(teamId, queryVec, RETRIEVE_K);
  } catch {
    // No embedding provider / no knowledge yet — answer from persona only.
  }

  const grounded = chunks.some((c) => c.distance <= GROUNDED_MAX_DISTANCE);
  const context = chunks.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n');
  const system = buildSystemPrompt(agent.persona, context);

  const messagesForModel = history.length ? history : [{ role: 'user' as const, content: latestUserText }];
  const { text } = await client.chat({ model, system, messages: messagesForModel, maxTokens: 500 });

  return {
    body: text.trim(),
    grounded,
    chunks: chunks.length,
    wantsHuman: detectWantsHuman(latestUserText),
  };
}

export type ConversationContext = { teamId: string; history: ChatMsg[]; latestUserText: string };

/** Load recent messages for a conversation and shape them for the model. */
export async function loadConversationContext(conversationId: string, teamId: string): Promise<ConversationContext> {
  const rows = await getDb()
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const recent = rows.slice(-HISTORY_LIMIT);
  const history: ChatMsg[] = recent
    .filter((m) => m.body && m.type === 'text')
    .map((m) => ({ role: m.direction === 'inbound' ? ('user' as const) : ('assistant' as const), content: m.body as string }));

  const lastInbound = [...rows].reverse().find((m) => m.direction === 'inbound' && m.body);
  return { teamId, history, latestUserText: lastInbound?.body ?? '' };
}

/** Generate a reply for an existing conversation. */
export async function generateReplyForConversation(conversationId: string, teamId: string): Promise<ReplyResult> {
  const ctx = await loadConversationContext(conversationId, teamId);
  if (!ctx.latestUserText) throw new Error('Belum ada pesan masuk pada percakapan ini.');
  return generateReplyForTeam(teamId, ctx.history, ctx.latestUserText);
}
