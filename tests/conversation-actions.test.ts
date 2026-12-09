import { beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contacts, conversations, messages, teams, users } from '@/db/schema';
import { SendError } from '@/lib/outbound';
import {
  assignConversation,
  openForTeam,
  setStatus,
  transferTeam,
} from '@/lib/conversation-actions';

const run = ulid().slice(-8).toLowerCase();
const admin = { id: ulid(), role: 'admin', teamId: null };
const teamA = ulid();
const teamB = ulid();
const agentA = ulid();

async function makeConversation(contactName: string, teamId: string): Promise<{ convId: string; contactId: string }> {
  const db = getDb();
  const now = new Date();
  const contactId = ulid();
  const convId = ulid();
  await db.insert(contacts).values({ id: contactId, name: contactName, phoneE164: `+62${ulid().slice(-9)}`, createdAt: now, updatedAt: now });
  await db.insert(conversations).values({ id: convId, contactId, teamId, status: 'open', handledBy: 'ai', unreadCount: 0, lastInboundAt: now, lastMessageAt: now, createdAt: now, updatedAt: now });
  return { convId, contactId };
}

beforeAll(async () => {
  const db = getDb();
  const now = new Date();
  await db.insert(teams).values([
    { id: teamA, name: `Sales ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now },
    { id: teamB, name: `CS ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now },
  ]);
  await db.insert(users).values({ id: agentA, name: `Agent ${run}`, email: `a-${run}@x.com`, password: 'x', role: 'agent', teamId: teamA, isOnline: true, createdAt: now, updatedAt: now });
});

describe('conversation actions (rules 5–8)', () => {
  it('take assigns the agent and parks AI → human', async () => {
    const { convId } = await makeConversation(`Take ${run}`, teamA);
    await assignConversation(admin, convId, agentA);
    const conv = (await getDb().select().from(conversations).where(eq(conversations.id, convId)).limit(1))[0];
    expect(conv.assigneeId).toBe(agentA);
    expect(conv.handledBy).toBe('human');
  });

  it('marking closed sets status and writes a system message', async () => {
    const { convId } = await makeConversation(`Close ${run}`, teamA);
    await setStatus(admin, convId, 'closed');
    const conv = (await getDb().select().from(conversations).where(eq(conversations.id, convId)).limit(1))[0];
    expect(conv.status).toBe('closed');
    const sys = await getDb()
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, convId), eq(messages.senderType, 'system')));
    expect(sys.length).toBeGreaterThan(0);
  });

  it('transfer moves the conversation to another team and clears the assignee', async () => {
    const { convId } = await makeConversation(`Transfer ${run}`, teamA);
    await transferTeam(admin, convId, teamB);
    const conv = (await getDb().select().from(conversations).where(eq(conversations.id, convId)).limit(1))[0];
    expect(conv.teamId).toBe(teamB);
    expect(conv.assigneeId).toBeNull();
  });

  it('open-for-team creates a second active conversation, idempotently', async () => {
    const { convId, contactId } = await makeConversation(`Open ${run}`, teamA);
    const first = await openForTeam(admin, convId, teamB);
    expect(first.created).toBe(true);
    const second = await openForTeam(admin, convId, teamB);
    expect(second.created).toBe(false);
    expect(second.conversationId).toBe(first.conversationId);

    const active = await getDb()
      .select()
      .from(conversations)
      .where(eq(conversations.contactId, contactId));
    expect(active.length).toBe(2); // one in teamA, one in teamB
  });

  it('rejects an invalid status', async () => {
    const { convId } = await makeConversation(`Bad ${run}`, teamA);
    await expect(setStatus(admin, convId, 'bogus')).rejects.toBeInstanceOf(SendError);
  });
});
