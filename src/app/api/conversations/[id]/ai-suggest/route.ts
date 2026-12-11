import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { conversations } from '@/db/schema';
import { canViewConversation, getCurrentUser } from '@/lib/auth';
import { generateReplyForConversation } from '@/lib/ai/reply';
import { getPendingDraft, setDraftStatus, upsertPendingDraft } from '@/lib/ai/drafts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function loadAuthorized(id: string) {
  const user = await getCurrentUser();
  if (!user) return { error: NextResponse.json({ message: 'Unauthenticated.' }, { status: 401 }) };
  const conv = (await getDb().select().from(conversations).where(eq(conversations.id, id)).limit(1))[0];
  if (!conv) return { error: NextResponse.json({ message: 'Not found' }, { status: 404 }) };
  if (!canViewConversation(user, conv)) return { error: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  return { conv };
}

// Current pending draft for the conversation (shown in the composer).
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { error } = await loadAuthorized(id);
  if (error) return error;
  const draft = await getPendingDraft(id);
  return NextResponse.json({ draft: draft ? { id: draft.id, body: draft.body, source: draft.source } : null });
}

// Agent clicks "Sarankan AI" → generate a manual draft (never auto-sends).
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { conv, error } = await loadAuthorized(id);
  if (error) return error;

  try {
    const result = await generateReplyForConversation(id, conv!.teamId);
    const draft = await upsertPendingDraft(id, conv!.teamId, result.body, 'manual');
    return NextResponse.json({
      draft: { id: draft.id, body: draft.body, source: draft.source },
      grounded: result.grounded,
      wantsHuman: result.wantsHuman,
    });
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : 'Gagal menghasilkan draf.' },
      { status: 400 },
    );
  }
}

// Discard the pending draft.
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { error } = await loadAuthorized(id);
  if (error) return error;
  const draft = await getPendingDraft(id);
  if (draft) await setDraftStatus(draft.id, 'discarded');
  return NextResponse.json({ ok: true });
}
