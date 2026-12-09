import 'server-only';

import { and, desc, eq, gte, ne, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels, contacts, conversations, messages, users } from '@/db/schema';
import { canSeeAllTeams } from '@/lib/auth';
import type { User } from '@/db/schema';

export type Period = 'today' | '7d' | '30d';

export function periodStart(period: Period, now: Date): Date {
  if (period === 'today') {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const days = period === '30d' ? 30 : 7;
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

export type Dashboard = {
  period: Period;
  kpi: {
    chatMasuk: number;
    belumDibalas: number;
    aiShare: number; // 0..1 of outbound messages sent by AI
    avgFirstResponseSecs: number;
  };
  perDay: Array<{ day: string; human: number; ai: number }>;
  perAgent: Array<{ name: string; count: number }>;
  perChannel: Array<{ name: string; count: number }>;
  needsAttention: Array<{ id: string; contactName: string | null; snippet: string | null; sentiment: string | null }>;
};

export async function getDashboard(
  user: Pick<User, 'role' | 'teamId'>,
  period: Period,
  now: Date,
): Promise<Dashboard> {
  const db = getDb();
  const start = periodStart(period, now);
  const scoped = !canSeeAllTeams(user);
  const teamId = user.teamId ?? '';
  const teamCond: SQL | undefined = scoped ? eq(conversations.teamId, teamId) : undefined;
  const and2 = (...xs: Array<SQL | undefined>) => and(...xs.filter(Boolean) as SQL[]);

  // Inbound messages in the window.
  const [{ chatMasuk }] = await db
    .select({ chatMasuk: sql<number>`count(*)::int` })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and2(eq(messages.direction, 'in'), gte(messages.createdAt, start), teamCond));

  // Currently unanswered open conversations.
  const [{ belumDibalas }] = await db
    .select({ belumDibalas: sql<number>`count(*)::int` })
    .from(conversations)
    .where(
      and2(
        ne(conversations.status, 'closed'),
        sql`${conversations.lastInboundAt} is not null and (${conversations.lastMessageAt} is null or ${conversations.lastInboundAt} >= ${conversations.lastMessageAt})`,
        teamCond,
      ),
    );

  // AI share of outbound messages in the window.
  const outBySender = await db
    .select({ senderType: messages.senderType, c: sql<number>`count(*)::int` })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and2(eq(messages.direction, 'out'), gte(messages.createdAt, start), teamCond))
    .groupBy(messages.senderType);
  const outTotal = outBySender.reduce((s, r) => s + r.c, 0);
  const outAi = outBySender.find((r) => r.senderType === 'ai')?.c ?? 0;
  const aiShare = outTotal > 0 ? outAi / outTotal : 0;

  // Average first response time (first inbound -> first outbound) for conversations started in the window.
  const teamSql = scoped ? sql`and c.team_id = ${teamId}` : sql``;
  const frtResult = await db.execute(sql`
    select coalesce(avg(extract(epoch from (o.first_out - i.first_in))), 0)::float as secs
    from (select conversation_id, min(created_at) as first_in from messages where direction = 'in' group by conversation_id) i
    join (select conversation_id, min(created_at) as first_out from messages where direction = 'out' group by conversation_id) o
      on o.conversation_id = i.conversation_id
    join conversations c on c.id = i.conversation_id
    where c.created_at >= ${start} and o.first_out > i.first_in ${teamSql}
  `);
  const frtRows = (frtResult as unknown as { rows?: Array<{ secs: number }> }).rows ?? (frtResult as unknown as Array<{ secs: number }>);
  const avgFirstResponseSecs = Math.round(Number(frtRows?.[0]?.secs ?? 0));

  // Conversations per day, split human vs AI.
  const dayExpr = sql<string>`to_char(date(${conversations.createdAt}), 'YYYY-MM-DD')`;
  const perDayRows = await db
    .select({ day: dayExpr, handledBy: conversations.handledBy, c: sql<number>`count(*)::int` })
    .from(conversations)
    .where(and2(gte(conversations.createdAt, start), teamCond))
    .groupBy(dayExpr, conversations.handledBy)
    .orderBy(dayExpr);
  const perDayMap = new Map<string, { day: string; human: number; ai: number }>();
  for (const r of perDayRows) {
    const e = perDayMap.get(r.day) ?? { day: r.day, human: 0, ai: 0 };
    if (r.handledBy === 'ai') e.ai += r.c;
    else e.human += r.c;
    perDayMap.set(r.day, e);
  }
  const perDay = [...perDayMap.values()];

  // Conversations per agent.
  const perAgent = (
    await db
      .select({ name: users.name, count: sql<number>`count(*)::int` })
      .from(conversations)
      .innerJoin(users, eq(users.id, conversations.assigneeId))
      .where(and2(gte(conversations.createdAt, start), teamCond))
      .groupBy(users.name)
      .orderBy(desc(sql`count(*)`))
      .limit(10)
  ).map((r) => ({ name: r.name, count: r.count }));

  // Conversations per channel.
  const perChannel = (
    await db
      .select({ name: channels.name, count: sql<number>`count(*)::int` })
      .from(conversations)
      .innerJoin(channels, eq(channels.id, conversations.channelId))
      .where(and2(gte(conversations.createdAt, start), teamCond))
      .groupBy(channels.name)
      .orderBy(desc(sql`count(*)`))
      .limit(10)
  ).map((r) => ({ name: r.name, count: r.count }));

  // Needs attention: unanswered or negative sentiment.
  const snippet = sql<
    string | null
  >`(select m.body from messages m where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`;
  const needsAttention = await db
    .select({ id: conversations.id, contactName: contacts.name, snippet, sentiment: conversations.sentiment })
    .from(conversations)
    .leftJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(
      and2(
        ne(conversations.status, 'closed'),
        or(
          sql`${conversations.lastInboundAt} is not null and (${conversations.lastMessageAt} is null or ${conversations.lastInboundAt} >= ${conversations.lastMessageAt})`,
          eq(conversations.sentiment, 'negative'),
        ),
        teamCond,
      ),
    )
    .orderBy(desc(conversations.lastInboundAt))
    .limit(10);

  return {
    period,
    kpi: { chatMasuk, belumDibalas, aiShare, avgFirstResponseSecs },
    perDay,
    perAgent,
    needsAttention,
    perChannel,
  };
}
