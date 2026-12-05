import { describe, expect, it } from 'vitest';
import { ulid } from 'ulid';
import { runJob } from '@/lib/jobs';

describe('QStash job runner (AC #2)', () => {
  it('fails on the first attempt, succeeds on retry, and is idempotent', async () => {
    const key = `test_${ulid()}`;

    // First delivery: the sample job throws so QStash would retry.
    await expect(runJob('sample', key, { hello: 'world' })).rejects.toThrow();

    // Retry: succeeds on the second attempt.
    const retry = await runJob('sample', key, { hello: 'world' });
    expect(retry.status).toBe('completed');
    expect(retry.attempts).toBe(2);

    // Duplicate delivery of a completed job is skipped, never reprocessed.
    const duplicate = await runJob('sample', key, { hello: 'world' });
    expect(duplicate.status).toBe('skipped');
  });
});
