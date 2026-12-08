import { beforeAll, describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { contacts, conversations, teams, users } from '@/db/schema';
import { listConversations } from '@/lib/inbox';

const run = ulid().slice(-8).toLowerCase();
const salesTeam = ulid();
const csTeam = ulid();
const csAgent = ulid();
const contactId = ulid();
const salesConv = ulid();
const csConv = ulid();

beforeAll(async () => {
  const db = getDb();
  const now = new Date();
  await db.insert(teams).values([
    { id: salesTeam, name: `Sales ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now },
    { id: csTeam, name: `CS ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now },
  ]);
  await db.insert(users).values({
    id: csAgent,
    name: `CS Agent ${run}`,
    email: `cs-${run}@example.com`,
    password: 'x',
    role: 'agent',
    teamId: csTeam,
    isOnline: true,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(contacts).values({ id: contactId, name: `Kontak ${run}`, phoneE164: `+62${run}`, createdAt: now, updatedAt: now });
  await db.insert(conversations).values([
    { id: salesConv, contactId, teamId: salesTeam, status: 'open', handledBy: 'human', unreadCount: 0, lastMessageAt: now, createdAt: now, updatedAt: now },
    { id: csConv, contactId, teamId: csTeam, status: 'open', handledBy: 'human', assigneeId: csAgent, unreadCount: 0, lastMessageAt: now, createdAt: now, updatedAt: now },
  ]);
});

describe('conversation list scoping (AC #5 / rule 11)', () => {
  it('a CS agent sees only their team’s conversation, not Sales', async () => {
    const rows = await listConversations({ id: csAgent, role: 'agent', teamId: csTeam });
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(csConv);
    expect(ids).not.toContain(salesConv);
  });

  it('an admin sees both teams', async () => {
    const rows = await listConversations({ id: ulid(), role: 'admin', teamId: null });
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(csConv);
    expect(ids).toContain(salesConv);
  });

  it('the "mine" filter returns only conversations assigned to the agent', async () => {
    const rows = await listConversations({ id: csAgent, role: 'agent', teamId: csTeam }, { filter: 'mine' });
    expect(rows.every((r) => r.assigneeId === csAgent)).toBe(true);
    expect(rows.map((r) => r.id)).toContain(csConv);
  });
});
