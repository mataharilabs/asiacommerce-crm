import { NextRequest, NextResponse } from 'next/server';
import { Receiver } from '@upstash/qstash';
import { env } from '@/env';
import { JobError, isKnownJob, runJob } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * QStash delivers each job as an HTTP POST here (AC #2). We verify the Upstash
 * signature, dedupe on the Upstash message id, and return 500 on a job failure
 * so QStash retries automatically.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const signature = req.headers.get('upstash-signature') ?? '';
  const body = await req.text();

  const receiver = new Receiver({
    currentSigningKey: env.qstashCurrentKey,
    nextSigningKey: env.qstashNextKey,
  });

  let valid = false;
  try {
    valid = await receiver.verify({ signature, body });
  } catch {
    valid = false;
  }
  if (!valid) {
    return NextResponse.json({ status: 'invalid_signature' }, { status: 401 });
  }

  if (!isKnownJob(job)) {
    return NextResponse.json({ status: 'not_found' }, { status: 404 });
  }

  const idempotencyKey = req.headers.get('upstash-message-id') || `${job}:${body}`;
  let payload: unknown = {};
  try {
    payload = body ? JSON.parse(body) : {};
  } catch {
    payload = { raw: body };
  }

  try {
    const result = await runJob(job, idempotencyKey, payload);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof JobError) {
      // 5xx tells QStash to retry.
      return NextResponse.json({ status: 'retry', message: error.message }, { status: 500 });
    }
    throw error;
  }
}
