import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { createContact, listContacts } from '@/lib/contacts';
import { normalizeE164 } from '@/lib/phone';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const contacts = await listContacts({
    q: sp.get('q')?.trim() || undefined,
    labelId: sp.get('labelId') || undefined,
    ownerId: sp.get('ownerId') || undefined,
  });
  return NextResponse.json({ contacts });
}

const createSchema = z.object({
  name: z.string().optional(),
  phoneE164: z.string().optional(),
  email: z.string().optional(),
  company: z.string().optional(),
  city: z.string().optional(),
  interest: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });

  const data = { ...parsed.data };
  if (data.phoneE164) data.phoneE164 = normalizeE164(data.phoneE164);

  const result = await createContact(data);
  return NextResponse.json(result, { status: 201 });
}
