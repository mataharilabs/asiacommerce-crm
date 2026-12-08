import { describe, expect, it } from 'vitest';
import { signHmac, verifyHmacSignature } from '@/lib/webhook-signature';

describe('webhook HMAC signature', () => {
  const secret = 'whsec_test';
  const body = JSON.stringify({ event: 'message', id: 'abc' });

  it('accepts a correct signature', () => {
    expect(verifyHmacSignature(body, signHmac(body, secret), secret)).toBe(true);
  });

  it('rejects a wrong signature, wrong secret, or empty input', () => {
    expect(verifyHmacSignature(body, signHmac(body, 'other'), secret)).toBe(false);
    expect(verifyHmacSignature(body, 'deadbeef', secret)).toBe(false);
    expect(verifyHmacSignature(body, '', secret)).toBe(false);
    expect(verifyHmacSignature(body, signHmac(body, secret), '')).toBe(false);
  });
});
