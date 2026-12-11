import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { channels, conversations } from '@/db/schema';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Remove a channel (e.g. a failed/abandoned connection). Admin-only. Refuses if
// the channel already has conversations, to avoid orphaning the thread history.
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) {
    return NextResponse.json({ message: 'Hanya admin yang bisa menghapus channel.' }, { status: 403 });
  }

  const { id } = await ctx.params;
  const db = getDb();

  const channel = (await db.select({ id: channels.id }).from(channels).where(eq(channels.id, id)).limit(1))[0];
  if (!channel) return NextResponse.json({ message: 'Channel tidak ditemukan.' }, { status: 404 });

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(conversations)
    .where(eq(conversations.channelId, id));
  if (count > 0) {
    return NextResponse.json(
      { message: `Channel punya ${count} percakapan — tidak bisa dihapus. Putuskan saja.` },
      { status: 409 },
    );
  }

  await db.delete(channels).where(eq(channels.id, id));
  return NextResponse.json({ ok: true });
}
