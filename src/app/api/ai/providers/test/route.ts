import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { testProvider } from '@/lib/ai/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const schema = z.object({ provider: z.enum(['anthropic', 'openai', 'google']) });

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  const result = await testProvider(parsed.data.provider);
  return NextResponse.json(result);
}
