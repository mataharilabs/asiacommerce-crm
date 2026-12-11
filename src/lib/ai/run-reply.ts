import 'server-only';

import { eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { conversationEvents, conversations, messages, type Conversation } from '@/db/schema';
import { publishJob, qstashConfigured } from '@/lib/qstash';
import { emitActivity } from '@/lib/realtime';
import { getAgentForTeam } from './agents';
import { upsertPendingDraft } from './drafts';
import { generateReplyForConversation } from './reply';

/** Pure gate: should auto AI run for this inbound? (agent on + unassigned + has text) */
export function shouldAutoRun(
  agent: { mode: string; autoRun: boolean } | null | undefined,
  assigneeId: string | null,
  body: string | null,
): boolean {
  if (!body?.trim()) return false;
  if (assigneeId) return false;
  if (!agent || agent.mode === 'off' || !agent.autoRun) return false;
  return true;
}

/** Hand off to a human when the customer asks, or the answer isn't grounded. */
export function isHandoff(result: { wantsHuman: boolean; grounded: boolean }): boolean {
  return result.wantsHuman || !result.grounded;
}

async function logAiEvent(conversationId: string, type: string, meta: Record<string, unknown>): Promise<void> {
  const now = new Date();
  await getDb().insert(conversationEvents).values({
    id: ulid(),
    conversationId,
    type,
    actorType: 'ai',
    meta,
    createdAt: now,
    updatedAt: now,
  });
}

/**
 * Decide — cheaply — whether an inbound message should kick off the AI. Only
 * when QStash is configured (async), the conversation is unassigned (no human
 * has taken it), and the team's agent is enabled with auto-run on. Called from
 * the ingestion path; never throws into it.
 */
export async function maybeEnqueueAiReply(opts: {
  conversationId: string;
  teamId: string;
  assigneeId: string | null;
  body: string | null;
}): Promise<void> {
  if (!opts.body?.trim() || opts.assigneeId) return; // nothing to do / human owns it
  if (!qstashConfigured()) return; // run async or not at all; manual suggest covers sync envs
  const agent = await getAgentForTeam(opts.teamId);
  if (!shouldAutoRun(agent, opts.assigneeId, opts.body)) return;
  await publishJob('ai-reply', { conversationId: opts.conversationId });
}

async function sendAiMessage(conv: Conversation, body: string, agentId: string): Promise<void> {
  const db = getDb();
  const now = new Date();
  const messageId = ulid();
  await db.insert(messages).values({
    id: messageId,
    conversationId: conv.id,
    contactId: conv.contactId,
    channelId: conv.channelId,
    direction: 'out',
    senderType: 'ai',
    type: 'text',
    body,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });
  await db
    .update(conversations)
    .set({
      handledBy: 'ai',
      aiAgentId: agentId,
      status: conv.status === 'new' ? 'open' : conv.status,
      lastMessageAt: now,
      updatedAt: now,
    })
    .where(eq(conversations.id, conv.id));
  await logAiEvent(conv.id, 'ai_replied', {});
  await emitActivity(conv.teamId, conv.id);

  const { deliverMessage } = await import('@/lib/outbound');
  if (qstashConfigured()) {
    await publishJob('send-message', { messageId });
  } else {
    try {
      await deliverMessage(messageId);
    } catch {
      // failure already recorded on the message row
    }
  }
}

/**
 * Run the AI for a conversation (the `ai-reply` job). Re-checks the gate (a
 * human may have grabbed it since enqueue). Auto mode sends unless it should
 * hand off; draft mode (and any handoff) leaves a pending draft for an agent.
 */
export async function runAiReply(conversationId: string): Promise<void> {
  const db = getDb();
  const conv = (await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1))[0];
  if (!conv || conv.status === 'closed' || conv.assigneeId) return;

  const agent = await getAgentForTeam(conv.teamId);
  if (!agent || agent.mode === 'off' || !agent.autoRun) return;

  const result = await generateReplyForConversation(conversationId, conv.teamId);
  const handoff = isHandoff(result);

  if (agent.mode === 'auto' && !handoff) {
    await sendAiMessage(conv, result.body, agent.id);
    return;
  }

  // Draft mode, or auto + handoff: leave the AI's attempt as a draft for a human.
  await upsertPendingDraft(conversationId, conv.teamId, result.body, 'auto');
  await logAiEvent(
    conversationId,
    handoff ? 'ai_handoff' : 'ai_drafted',
    handoff ? { reason: result.wantsHuman ? 'wants_human' : 'low_confidence' } : { chunks: result.chunks },
  );
  await emitActivity(conv.teamId, conversationId);
}
