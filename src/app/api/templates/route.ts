import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createTemplate, listQuickReplies } from '@/lib/templates';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const templates = await listQuickReplies(user);
  return NextResponse.json({ templates });
}

const schema = z.object({
  shortcut: z.string().optional().nullable(),
  title: z.string().min(1),
  body: z.string().min(1),
  teamId: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  const result = await createTemplate(parsed.data);
  return NextResponse.json(result, { status: 201 });
}
