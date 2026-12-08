import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels } from '@/db/schema';
import { ROLE_ADMIN, canAccessTeam, getCurrentUser } from '@/lib/auth';
import { getAdapter } from '@/lib/channels';
import { setChannelConnection } from '@/lib/inbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const channel = (await getDb().select().from(channels).where(eq(channels.id, id)).limit(1))[0];
  if (!channel) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  if (user.role !== ROLE_ADMIN && !(channel.teamId && canAccessTeam(user, channel.teamId))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }

  try {
    await getAdapter(channel).logout();
  } catch {
    // ignore gateway errors; we still mark the channel disconnected locally
  }
  await setChannelConnection(id, 'disconnected');
  return NextResponse.json({ ok: true, status: 'disconnected' });
}
