import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels } from '@/db/schema';
import { canAccessTeam, getCurrentUser } from '@/lib/auth';
import { getAdapter } from '@/lib/channels';
import { setChannelConnection } from '@/lib/inbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Polled every ~3s by the Add-number wizard until the channel is connected. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const channel = (await getDb().select().from(channels).where(eq(channels.id, id)).limit(1))[0];
  if (!channel) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  if (channel.teamId && !canAccessTeam(user, channel.teamId)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }

  try {
    const { qr, state } = await getAdapter(channel).qr();
    await setChannelConnection(id, state);
    return NextResponse.json({ qr, state });
  } catch {
    return NextResponse.json(
      { qr: null, state: channel.status, error: 'Gateway tidak terjangkau.' },
      { status: 502 },
    );
  }
}
