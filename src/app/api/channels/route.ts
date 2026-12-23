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
import { createGatewaySession, deleteGatewaySession, setGatewayWebhook } from '@/lib/channels/gateway-admin';
import { encryptJson } from '@/lib/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Cap on WhatsApp numbers (Baileys). All numbers share one multi-session gateway
// on the VPS; keep the cap small on purpose. Other channel types (Instagram, …)
// are not counted against this limit.
const MAX_WHATSAPP_CHANNELS = 2;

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

  const { name, teamId } = parsed.data;

  const existingWa = await getDb()
    .select({ id: channels.id })
    .from(channels)
    .where(eq(channels.type, 'whatsapp'));
  if (existingWa.length >= MAX_WHATSAPP_CHANNELS) {
    return NextResponse.json(
      { message: `Maksimal ${MAX_WHATSAPP_CHANNELS} nomor WhatsApp. Putuskan salah satu dulu untuk menambah yang baru.` },
      { status: 409 },
    );
  }

  const id = ulid();
  const now = new Date();
  const webhookSecret = crypto.randomBytes(24).toString('hex');
  const webhookUrl = `${env.appUrl}/api/webhooks/baileys/${id}`;

  // One gateway for all numbers: spin up a session, then point it at our webhook.
  // The admin never sees a URL/key/secret — the CRM wires it end-to-end.
  let session;
  try {
    session = await createGatewaySession(name);
  } catch {
    return NextResponse.json(
      { message: 'Gagal membuat sesi di gateway WhatsApp. Coba lagi sebentar.' },
      { status: 502 },
    );
  }

  try {
    await setGatewayWebhook(session.id, webhookUrl, webhookSecret);
  } catch {
    await deleteGatewaySession(session.id); // roll back the orphaned session
    return NextResponse.json(
      { message: 'Gagal menautkan webhook ke gateway WhatsApp. Coba lagi sebentar.' },
      { status: 502 },
    );
  }

  const credentials = encryptJson({
    gatewayUrl: session.gatewayUrl,
    apiKey: session.apiKey,
    webhookSecret,
  });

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
    },
    { status: 201 },
  );
}
