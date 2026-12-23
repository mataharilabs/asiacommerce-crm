import 'server-only';
import { env } from '@/env';

/**
 * Thin client for the single shared wa-gateway `/admin` API. One gateway process
 * on the VPS hosts every WhatsApp number as a "session"; the CRM creates/removes
 * sessions and registers their webhook on the admin's behalf, so the Add-number
 * wizard never asks anyone to paste a gateway URL, API key, or webhook secret.
 */

export type CreatedSession = {
  id: string;
  name: string;
  apiKey: string;
  gatewayUrl: string;
};

function base(): string {
  return env.waGatewayUrl.replace(/\/$/, '');
}

function adminHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${env.waGatewayAdminToken}`,
  };
}

/** The `<sessionId>` embedded in a stored `gatewayUrl` (…/s/<sessionId>). */
export function sessionIdFromGatewayUrl(gatewayUrl: string): string | null {
  const m = gatewayUrl.match(/\/s\/([^/]+)\/?$/);
  return m ? m[1] : null;
}

export async function createGatewaySession(name: string): Promise<CreatedSession> {
  const res = await fetch(`${base()}/admin/sessions`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ name }),
  });
  if (!res.ok) {
    throw new Error(`Gateway create-session failed: ${res.status} ${await res.text().catch(() => '')}`);
  }
  return (await res.json()) as CreatedSession;
}

export async function setGatewayWebhook(
  sessionId: string,
  webhookUrl: string,
  webhookSecret: string,
): Promise<void> {
  const res = await fetch(`${base()}/admin/sessions/${sessionId}/webhook`, {
    method: 'POST',
    headers: adminHeaders(),
    body: JSON.stringify({ webhookUrl, webhookSecret }),
  });
  if (!res.ok) {
    throw new Error(`Gateway set-webhook failed: ${res.status} ${await res.text().catch(() => '')}`);
  }
}

/** Best-effort teardown; never throws so channel deletion isn't blocked. */
export async function deleteGatewaySession(sessionId: string): Promise<void> {
  try {
    await fetch(`${base()}/admin/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
  } catch {
    // ignore — the session may already be gone, or the gateway briefly down.
  }
}
