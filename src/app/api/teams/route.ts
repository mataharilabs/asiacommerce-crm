import { NextResponse } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb } from '@/db';
import { teams } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const rows = await getDb().select().from(teams).orderBy(asc(teams.name));
  return NextResponse.json({ teams: rows.map((t) => ({ id: t.id, name: t.name })) });
}
