import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { toProfile } from '@/lib/profile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  }
  return NextResponse.json({ user: toProfile(user) });
}
