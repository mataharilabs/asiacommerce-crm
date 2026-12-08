import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listQuickReplies } from '@/lib/templates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const templates = await listQuickReplies(user);
  return NextResponse.json({ templates });
}
