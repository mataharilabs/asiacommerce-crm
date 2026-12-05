import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { verifyPassword } from '@/lib/password';
import { createSession } from '@/lib/session';
import { toProfile } from '@/lib/profile';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });
  }

  const { email, password } = parsed.data;
  const user = (
    await getDb().select().from(users).where(eq(users.email, email)).limit(1)
  )[0];

  if (!user || !(await verifyPassword(password, user.password))) {
    return NextResponse.json({ message: 'Email atau kata sandi salah.' }, { status: 422 });
  }

  await createSession({ userId: user.id, role: user.role, teamId: user.teamId ?? null });

  return NextResponse.json({ user: toProfile(user) });
}
