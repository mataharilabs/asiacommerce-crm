import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { conversations } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { listTeamAgents } from '@/lib/conversation-actions';
import { SendError } from '@/lib/outbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const conv = (
    await getDb().select().from(conversations).where(eq(conversations.id, id)).limit(1)
  )[0];
  if (!conv) return NextResponse.json({ message: 'Not found' }, { status: 404 });

  try {
    const agents = await listTeamAgents(user, conv.teamId);
    return NextResponse.json({ agents });
  } catch (error) {
    if (error instanceof SendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
