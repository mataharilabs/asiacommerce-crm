import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/cron/[task]/route';

function request(task: string, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost/api/cron/${task}`, { headers });
}

function params(task: string) {
  return { params: Promise.resolve({ task }) };
}

describe('cron endpoint (AC #4)', () => {
  it('rejects a call with no secret', async () => {
    const res = await GET(request('ping'), params('ping'));
    expect(res.status).toBe(401);
  });

  it('rejects a call with the wrong secret', async () => {
    const res = await GET(request('ping', { authorization: 'Bearer wrong' }), params('ping'));
    expect(res.status).toBe(401);
  });

  it('accepts ping with the bearer secret', async () => {
    const res = await GET(
      request('ping', { authorization: `Bearer ${process.env.CRON_SECRET}` }),
      params('ping'),
    );
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe('pong');
  });

  it('accepts ping with the x-cron-secret header', async () => {
    const res = await GET(
      request('ping', { 'x-cron-secret': String(process.env.CRON_SECRET) }),
      params('ping'),
    );
    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown task even with the secret', async () => {
    const res = await GET(
      request('nope', { authorization: `Bearer ${process.env.CRON_SECRET}` }),
      params('nope'),
    );
    expect(res.status).toBe(404);
  });
});
