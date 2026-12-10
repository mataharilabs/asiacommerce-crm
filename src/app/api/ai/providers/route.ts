import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ROLE_ADMIN, getCurrentUser } from '@/lib/auth';
import { getDefaults, listProviderConfigs, upsertProvider } from '@/lib/ai/settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const [providers, defaults] = await Promise.all([listProviderConfigs(), getDefaults()]);
  return NextResponse.json({ providers, defaults });
}

const schema = z.object({
  provider: z.enum(['anthropic', 'openai', 'google']),
  apiKey: z.string().optional(),
  enabled: z.boolean().optional(),
  chatModel: z.string().optional(),
  embeddingModel: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  const { provider, ...input } = parsed.data;
  await upsertProvider(provider, input);
  return NextResponse.json({ ok: true });
}
