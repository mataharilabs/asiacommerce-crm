import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { ulid } from 'ulid';
import { z } from 'zod';
import { getDb } from '@/db';
import { channels } from '@/db/schema';
import { env } from '@/env';
import { ROLE_ADMIN, canSeeAllTeams, getCurrentUser } from '@/lib/auth';
import { toChannelView } from '@/lib/channel-view';
import { encryptJson } from '@/lib/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });

  const db = getDb();
  const rows = canSeeAllTeams(user)
    ? await db.select().from(channels).orderBy(desc(channels.createdAt))
    : await db
        .select()
        .from(channels)
        .where(eq(channels.teamId, user.teamId ?? ''))
        .orderBy(desc(channels.createdAt));

  return NextResponse.json({ channels: rows.map(toChannelView) });
}

const createSchema = z.object({
  name: z.string().min(1),
  teamId: z.string().min(1),
  provider: z.literal('baileys').default('baileys'),
  gatewayUrl: z.string().url(),
  apiKey: z.string().min(1),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
  if (user.role !== ROLE_ADMIN) {
    return NextResponse.json({ message: 'Hanya admin yang bisa menambah nomor.' }, { status: 403 });
  }

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Input tidak valid.' }, { status: 422 });
  }

  const { name, teamId, gatewayUrl, apiKey } = parsed.data;
  const id = ulid();
  const now = new Date();
  const webhookSecret = crypto.randomBytes(24).toString('hex');
  const credentials = encryptJson({ gatewayUrl, apiKey, webhookSecret });

  await getDb().insert(channels).values({
    id,
    name,
    type: 'whatsapp',
    provider: 'baileys',
    teamId,
    status: 'pending_qr',
    credentials,
    createdAt: now,
    updatedAt: now,
  });

  // webhookUrl + secret are returned once so the admin can configure the gateway.
  return NextResponse.json(
    {
      channel: toChannelView({
        id,
        name,
        type: 'whatsapp',
        provider: 'baileys',
        phoneE164: null,
        teamId,
        status: 'pending_qr',
        credentials,
        connectedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
      webhookUrl: `${env.appUrl}/api/webhooks/baileys/${id}`,
      webhookSecret,
    },
    { status: 201 },
  );
}
