import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getConversationDetail } from '@/lib/inbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const detail = await getConversationDetail(user, id);

  if (detail === 'forbidden') return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  if (!detail) return NextResponse.json({ message: 'Not found' }, { status: 404 });

  return NextResponse.json({ conversation: detail });
}
