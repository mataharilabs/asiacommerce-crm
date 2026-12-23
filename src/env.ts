import 'server-only';

/**
 * Server-side environment access. Secrets are read lazily (not at import) so a
 * `next build` without secrets — e.g. in CI — never fails; each getter throws
 * only when the value is actually needed at request time.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback = ''): string {
  return process.env[name] ?? fallback;
}

export const env = {
  get appUrl() {
    return optional('NEXT_PUBLIC_APP_URL', 'http://localhost:3000');
  },
  get authSecret() {
    return required('AUTH_SECRET');
  },
  get dbUrl() {
    return required('DB_URL');
  },
  get dbUrlDirect() {
    return process.env.DB_URL_DIRECT || required('DB_URL');
  },
  get qstashCurrentKey() {
    return required('QSTASH_CURRENT_SIGNING_KEY');
  },
  get qstashNextKey() {
    return required('QSTASH_NEXT_SIGNING_KEY');
  },
  get qstashUrl() {
    return optional('QSTASH_URL', 'https://qstash.upstash.io');
  },
  get qstashToken() {
    return process.env.QSTASH_TOKEN ?? '';
  },
  get jobsCallbackUrl() {
    return process.env.JOBS_CALLBACK_URL || optional('NEXT_PUBLIC_APP_URL', 'http://localhost:3000');
  },
  get cronSecret() {
    return required('CRON_SECRET');
  },
  get pusher() {
    return {
      appId: required('PUSHER_APP_ID'),
      key: required('NEXT_PUBLIC_PUSHER_KEY'),
      secret: required('PUSHER_SECRET'),
      cluster: optional('NEXT_PUBLIC_PUSHER_CLUSTER', 'ap1'),
    };
  },
  // Single shared multi-session WhatsApp gateway (wa-gateway on the VPS). The CRM
  // drives it over its /admin API so adding a number is one click — no per-number
  // URL/key/webhook to paste by hand.
  get waGatewayUrl() {
    return required('WA_GATEWAY_URL');
  },
  get waGatewayAdminToken() {
    return required('WA_GATEWAY_ADMIN_TOKEN');
  },
};
