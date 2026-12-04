#!/usr/bin/env node
// AC #1 — proves the deployed app reads + writes Neon through the pooled connection.
// Usage: node scripts/verify-health.mjs https://<preview>.vercel.app
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!base) {
    console.error('Usage: node scripts/verify-health.mjs <base-url>');
    process.exit(1);
}

const res = await fetch(`${base}/api/health`);
const body = await res.json().catch(() => ({}));

console.log(`GET /api/health -> ${res.status}`);
console.log(JSON.stringify(body, null, 2));

const ok = res.status === 200 && body.status === 'ok' && body.read_write === true;
console.log(ok ? '\n✅ AC #1 (DB read/write) OK' : '\n❌ DB health check FAILED');
process.exit(ok ? 0 : 1);
