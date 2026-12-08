import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createNote } from '@/lib/notes';
import { SendError } from '@/lib/outbound';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ body: z.string().min(1) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const { id } = await ctx.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Catatan kosong.' }, { status: 422 });

  try {
    const result = await createNote(user, id, parsed.data.body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    throw error;
  }
}
