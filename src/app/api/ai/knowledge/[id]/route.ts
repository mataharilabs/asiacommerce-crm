import { NextResponse } from 'next/server';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { deleteKnowledge } from '@/lib/ai/knowledge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const teamId = new URL(req.url).searchParams.get('teamId');
  if (!teamId) return NextResponse.json({ message: 'teamId wajib.' }, { status: 422 });

  const { id } = await params;
  await deleteKnowledge(teamId, id);
  return NextResponse.json({ ok: true });
}
