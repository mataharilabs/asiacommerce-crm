#!/usr/bin/env node
// AC #2 — enqueue the sample job to QStash, then poll until QStash has delivered
// it. The job fails on attempt 1 and succeeds on the retry, so we expect to see
// attempts === 2 and status === completed.
// Usage: node scripts/verify-qstash.mjs https://<preview>.vercel.app <CRON_SECRET>
const base = (process.argv[2] ?? '').replace(/\/$/, '');
const secret = process.argv[3] ?? '';
if (!base || !secret) {
    console.error('Usage: node scripts/verify-qstash.mjs <base-url> <CRON_SECRET>');
    process.exit(1);
}

const auth = { Authorization: `Bearer ${secret}` };

const enqueueRes = await fetch(`${base}/api/cron/enqueue-sample`, { method: 'POST', headers: auth });
const enqueue = await enqueueRes.json().catch(() => ({}));
console.log(`POST /api/cron/enqueue-sample -> ${enqueueRes.status}`);
console.log(JSON.stringify(enqueue, null, 2));

if (enqueueRes.status !== 200 || !enqueue.message_id) {
    console.log('\n❌ Could not enqueue sample job');
    process.exit(1);
}

const key = enqueue.message_id;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let last = null;
for (let i = 0; i < 30; i++) {
    await sleep(2000);
    const res = await fetch(`${base}/api/cron/sample-status?key=${encodeURIComponent(key)}`, { headers: auth });
    last = await res.json().catch(() => ({}));
    console.log(`poll ${i + 1}: status=${last.status} attempts=${last.attempts ?? '-'}`);
    if (last.status === 'completed') break;
}

const ok = last && last.status === 'completed' && last.attempts >= 2;
console.log(
    ok
        ? `\n✅ AC #2 OK — job failed once then succeeded (attempts=${last.attempts})`
        : '\n❌ QStash retry demonstration did not complete (check QStash + JOBS_CALLBACK_URL)',
);
process.exit(ok ? 0 : 1);
