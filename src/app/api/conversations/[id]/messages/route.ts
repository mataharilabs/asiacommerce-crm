import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { SendError, sendMessage } from '@/lib/outbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  body: z.string().optional(),
  type: z.enum(['text', 'image', 'document', 'audio', 'video']).optional(),
  mediaUrl: z.string().url().optional(),
  caption: z.string().optional(),
  filename: z.string().optional(),
  channelId: z.string().optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  try {
    const result = await sendMessage(user, id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof SendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
