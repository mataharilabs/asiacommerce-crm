import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { conversations } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { authorizeChannel } from '@/lib/broadcast-policy';
import { getPusher } from '@/lib/pusher';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Pusher private-channel authorization mirrors the HTTP team policy (AC #5):
 * agents may only subscribe to their own team's / conversations' channels.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 403 });
  }

  const form = await req.formData();
  const socketId = String(form.get('socket_id') ?? '');
  const channel = String(form.get('channel_name') ?? '');

  const allowed = await authorizeChannel(user, channel, async (id) => {
    const conv = (
      await getDb().select().from(conversations).where(eq(conversations.id, id)).limit(1)
    )[0];
    return conv ?? null;
  });

  if (!allowed) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }

  const auth = getPusher().authorizeChannel(socketId, channel);
  return NextResponse.json(auth);
}
