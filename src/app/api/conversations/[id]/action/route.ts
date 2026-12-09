import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import {
  assignConversation,
  openForTeam,
  setStatus,
  transferTeam,
} from '@/lib/conversation-actions';
import { SendError } from '@/lib/outbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  action: z.enum(['assign', 'transfer', 'open_for_team', 'status']),
  assigneeId: z.string().optional(),
  teamId: z.string().optional(),
  status: z.string().optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });
  const { action, assigneeId, teamId, status } = parsed.data;

  try {
    switch (action) {
      case 'assign':
        if (!assigneeId) throw new SendError('assigneeId wajib.', 422);
        await assignConversation(user, id, assigneeId);
        return NextResponse.json({ ok: true });
      case 'transfer':
        if (!teamId) throw new SendError('teamId wajib.', 422);
        await transferTeam(user, id, teamId);
        return NextResponse.json({ ok: true });
      case 'open_for_team': {
        if (!teamId) throw new SendError('teamId wajib.', 422);
        const result = await openForTeam(user, id, teamId);
        return NextResponse.json(result);
      }
      case 'status':
        if (!status) throw new SendError('status wajib.', 422);
        await setStatus(user, id, status);
        return NextResponse.json({ ok: true });
    }
  } catch (error) {
    if (error instanceof SendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
