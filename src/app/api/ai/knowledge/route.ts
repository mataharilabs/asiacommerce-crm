import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { addKnowledge, listKnowledge } from '@/lib/ai/knowledge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const teamId = new URL(req.url).searchParams.get('teamId');
  if (!teamId) return NextResponse.json({ message: 'teamId wajib.' }, { status: 422 });

  return NextResponse.json({ entries: await listKnowledge(teamId) });
}

const schema = z.object({
  teamId: z.string().min(1),
  title: z.string().min(1),
  content: z.string().min(1),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  try {
    const { teamId, title, content } = parsed.data;
    const result = await addKnowledge(teamId, title, content);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : 'Gagal menyimpan knowledge.' },
      { status: 400 },
    );
  }
}
