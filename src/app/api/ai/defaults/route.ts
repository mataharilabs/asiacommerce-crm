import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { setSetting } from '@/lib/ai/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  chatProvider: z.enum(['anthropic', 'openai', 'google']).optional(),
  embeddingProvider: z.enum(['anthropic', 'openai', 'google']).optional(),
});

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  if (parsed.data.chatProvider) await setSetting('default_chat_provider', parsed.data.chatProvider);
  if (parsed.data.embeddingProvider) await setSetting('default_embedding_provider', parsed.data.embeddingProvider);
  return NextResponse.json({ ok: true });
}
