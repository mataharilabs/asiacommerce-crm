import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDashboard, type Period } from '@/lib/dashboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const p = req.nextUrl.searchParams.get('period');
  const period: Period = (['today', '7d', '30d'].includes(p ?? '') ? p : '7d') as Period;

  const data = await getDashboard(user, period, new Date());
  return NextResponse.json(data);
}
