import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { teams } from '@/db/schema';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { AGENT_MODES, getAgentViewsForTeams, upsertAgent } from '@/lib/ai/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const teamRows = await getDb().select({ id: teams.id, name: teams.name }).from(teams);
  const agents = await getAgentViewsForTeams(teamRows.map((t) => t.id));
  return NextResponse.json({ teams: teamRows, agents });
}

const schema = z.object({
  teamId: z.string().min(1),
  name: z.string().min(1).optional(),
  persona: z.string().optional(),
  chatProvider: z.enum(['anthropic', 'openai', 'google']).nullable().optional(),
  chatModel: z.string().nullable().optional(),
  mode: z.enum(AGENT_MODES).optional(),
  autoRun: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  const { teamId, ...input } = parsed.data;
  await upsertAgent(teamId, input);
  return NextResponse.json({ ok: true });
}
