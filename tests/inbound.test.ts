import { beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { channels, conversations, messages, teams, users } from '@/db/schema';
import { ingestMessage } from '@/lib/inbound';

const run = `t${ulid().slice(-10).toLowerCase()}`;
const teamId = ulid();
const channelId = ulid();
const agentId = ulid();
const phone = `+6281${Date.now().toString().slice(-9)}`;
const from = `${phone.replace('+', '')}@s.whatsapp.net`;

beforeAll(async () => {
  const db = getDb();
  const now = new Date();
  await db.insert(teams).values({ id: teamId, name: `Sales ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now });
  await db.insert(users).values({
    id: agentId,
    name: `Agent ${run}`,
    email: `agent-${run}@example.com`,
    password: 'x',
    role: 'agent',
    teamId,
    isOnline: true,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(channels).values({
    id: channelId,
    name: `WA ${run}`,
    type: 'whatsapp',
    provider: 'baileys',
    teamId,
    status: 'connected',
    createdAt: now,
    updatedAt: now,
  });
});

describe('inbound ingestion (rules 4–7)', () => {
  it('creates a contact + new conversation, assigns round-robin, inserts the message', async () => {
    const res = await ingestMessage(channelId, {
      externalId: `wamid.${run}.1`,
      from,
      fromMe: false,
      pushName: 'Budi',
      type: 'text',
      body: 'Halo pertama',
    });

    expect(res.deduped).toBe(false);
    expect(res.createdConversation).toBe(true);
    expect(res.conversationId).toBeTruthy();

    const conv = (await getDb().select().from(conversations).where(eq(conversations.id, res.conversationId!)).limit(1))[0];
    expect(conv.teamId).toBe(teamId);
    expect(conv.status).toBe('new');
    expect(conv.assigneeId).toBe(agentId); // round-robin to the only online agent
    expect(conv.unreadCount).toBe(1);
  });

  it('dedupes a repeated external id', async () => {
    const res = await ingestMessage(channelId, {
      externalId: `wamid.${run}.1`,
      from,
      fromMe: false,
      type: 'text',
      body: 'Halo pertama',
    });
    expect(res.deduped).toBe(true);
  });

  it('routes a second message to the same active conversation', async () => {
    const res = await ingestMessage(channelId, {
      externalId: `wamid.${run}.2`,
      from,
      fromMe: false,
      type: 'text',
      body: 'Halo kedua',
    });
    expect(res.deduped).toBe(false);
    expect(res.createdConversation).toBe(false);

    const count = await getDb()
      .select()
      .from(messages)
      .where(and(eq(messages.conversationId, res.conversationId!), eq(messages.direction, 'in')));
    expect(count.length).toBe(2);
  });
});
