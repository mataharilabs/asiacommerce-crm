import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { listLabels } from '@/lib/labels';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  return NextResponse.json({ labels: await listLabels() });
}
