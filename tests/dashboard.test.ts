import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { getDb } from '@/db';
import { channels, contacts, conversations, messages, teams } from '@/db/schema';
import { getDashboard, periodStart } from '@/lib/dashboard';

const admin = { role: 'admin', teamId: null };

describe('periodStart', () => {
  it('today is UTC midnight; 7d/30d are offsets', () => {
    const now = new Date('2026-12-08T10:30:00.000Z');
    expect(periodStart('today', now).toISOString()).toBe('2026-12-08T00:00:00.000Z');
    expect(periodStart('7d', now).getTime()).toBe(now.getTime() - 7 * 86400000);
    expect(periodStart('30d', now).getTime()).toBe(now.getTime() - 30 * 86400000);
  });
});

describe('dashboard KPIs from real data', () => {
  it('counts inbound messages and AI share within the window', async () => {
    const db = getDb();
    const now = new Date();
    const run = ulid().slice(-8).toLowerCase();
    const teamId = ulid();
    const channelId = ulid();
    const contactId = ulid();
    const convId = ulid();

    await db.insert(teams).values({ id: teamId, name: `Dash ${run}`, assignmentRule: 'round_robin', createdAt: now, updatedAt: now });
    await db.insert(channels).values({ id: channelId, name: `WA ${run}`, type: 'whatsapp', provider: 'baileys', teamId, status: 'connected', createdAt: now, updatedAt: now });
    await db.insert(contacts).values({ id: contactId, name: `K ${run}`, phoneE164: `+62${ulid().slice(-9)}`, createdAt: now, updatedAt: now });
    await db.insert(conversations).values({ id: convId, contactId, teamId, channelId, status: 'open', handledBy: 'ai', unreadCount: 0, lastInboundAt: now, lastMessageAt: now, createdAt: now, updatedAt: now });

    const before = await getDashboard(admin, '30d', now);

    const mk = (direction: string, senderType: string) => ({
      id: ulid(),
      conversationId: convId,
      contactId,
      channelId,
      direction,
      senderType,
      type: 'text',
      body: 'x',
      status: 'delivered',
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(messages).values([
      mk('in', 'contact'),
      mk('in', 'contact'),
      mk('out', 'ai'),
      mk('out', 'agent'),
    ]);

    const after = await getDashboard(admin, '30d', now);

    expect(after.kpi.chatMasuk - before.kpi.chatMasuk).toBe(2);
    expect(after.kpi.aiShare).toBeGreaterThan(0);
    expect(after.kpi.aiShare).toBeLessThanOrEqual(1);
  });
});
