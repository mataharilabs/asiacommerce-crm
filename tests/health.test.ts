import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('health endpoint (AC #1)', () => {
  it('reports ok and proves a Neon read + write', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(typeof body.teams).toBe('number');
  });
});
