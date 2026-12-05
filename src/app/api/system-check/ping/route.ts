import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getCurrentUser } from '@/lib/auth';
import { getPusher } from '@/lib/pusher';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** AC #3 — broadcast a ping on the caller's private channel so the SPA can
 *  measure Pusher round-trip latency. */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const nonce = typeof body?.nonce === 'string' ? body.nonce : randomUUID();
  const serverTime = new Date().toISOString();
  const channel = `private-user.${user.id}`;

  await getPusher().trigger(channel, 'system-ping', { nonce, serverTime });

  return NextResponse.json({ status: 'sent', nonce, serverTime, channel });
}
