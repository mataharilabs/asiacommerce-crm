import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { addContactLabel, getContactLabels, removeContactLabel } from '@/lib/labels';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ labelId: z.string().min(1) });

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  const { id } = await ctx.params;
  return NextResponse.json({ labels: await getContactLabels(id) });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'labelId wajib.' }, { status: 422 });
  await addContactLabel(id, parsed.data.labelId);
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'labelId wajib.' }, { status: 422 });
  await removeContactLabel(id, parsed.data.labelId);
  return NextResponse.json({ ok: true });
}
