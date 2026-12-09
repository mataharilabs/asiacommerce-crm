import 'server-only';

import { env } from '@/env';

export function qstashConfigured(): boolean {
  return Boolean(process.env.QSTASH_TOKEN);
}

/**
 * Publish a job to QStash, which will POST it back to /api/jobs/{job} with an
 * Upstash signature (verified there). QStash retries automatically on 5xx.
 */
export async function publishJob(job: string, payload: unknown): Promise<void> {
  const destination = `${env.jobsCallbackUrl.replace(/\/$/, '')}/api/jobs/${job}`;
  const res = await fetch(`${env.qstashUrl.replace(/\/$/, '')}/v2/publish/${destination}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.qstashToken}`,
      'Content-Type': 'application/json',
      'Upstash-Retries': '3',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`QStash publish failed: ${res.status} ${await res.text().catch(() => '')}`);
  }
}
