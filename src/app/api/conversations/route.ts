import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listConversations, type ConversationFilters } from '@/lib/inbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const filterParam = sp.get('filter');
  const opts: ConversationFilters = {
    filter: (['all', 'unanswered', 'mine', 'ai'].includes(filterParam ?? '')
      ? filterParam
      : undefined) as ConversationFilters['filter'],
    teamId: sp.get('teamId') ?? undefined,
    status: sp.get('status') ?? undefined,
    assigneeId: sp.get('assigneeId') ?? undefined,
    q: sp.get('q')?.trim() || undefined,
  };

  const conversations = await listConversations(user, opts);
  return NextResponse.json({ conversations });
}
