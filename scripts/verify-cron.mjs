#!/usr/bin/env node
// AC #4 — Vercel Cron endpoint: with the secret -> 200 pong; without -> 401.
// Usage: node scripts/verify-cron.mjs https://<preview>.vercel.app <CRON_SECRET>
const base = (process.argv[2] ?? '').replace(/\/$/, '');
const secret = process.argv[3] ?? '';
if (!base || !secret) {
    console.error('Usage: node scripts/verify-cron.mjs <base-url> <CRON_SECRET>');
    process.exit(1);
}

const noSecret = await fetch(`${base}/api/cron/ping`);
console.log(`GET /api/cron/ping (no secret) -> ${noSecret.status} (expect 401)`);

const withSecret = await fetch(`${base}/api/cron/ping`, {
    headers: { Authorization: `Bearer ${secret}` },
});
const body = await withSecret.json().catch(() => ({}));
console.log(`GET /api/cron/ping (with secret) -> ${withSecret.status} (expect 200)`);
console.log(JSON.stringify(body, null, 2));

const ok = noSecret.status === 401 && withSecret.status === 200 && body.status === 'pong';
console.log(ok ? '\n✅ AC #4 (cron secret) OK' : '\n❌ Cron check FAILED');
process.exit(ok ? 0 : 1);
