import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { incrementTemplateUsage } from '@/lib/templates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  const { id } = await ctx.params;
  await incrementTemplateUsage(id);
  return NextResponse.json({ ok: true });
}
