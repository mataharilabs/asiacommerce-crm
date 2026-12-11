import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { generateReplyForTeam } from '@/lib/ai/reply';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({ teamId: z.string().min(1), message: z.string().min(1) });

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  try {
    const { teamId, message } = parsed.data;
    const result = await generateReplyForTeam(teamId, [{ role: 'user', content: message }], message);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : 'Gagal menghasilkan balasan.' },
      { status: 400 },
    );
  }
}
