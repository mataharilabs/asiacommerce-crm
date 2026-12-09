import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createLabel, listLabels } from '@/lib/labels';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  return NextResponse.json({ labels: await listLabels() });
}

const schema = z.object({ name: z.string().min(1), color: z.string().default('#64748b') });

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Nama label wajib.' }, { status: 422 });
  const result = await createLabel(parsed.data.name, parsed.data.color);
  return NextResponse.json(result, { status: 201 });
}
