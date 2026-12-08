import { describe, expect, it } from 'vitest';
import { decryptJson, encryptJson } from '@/lib/crypto';

describe('credential encryption (rule 11)', () => {
  it('round-trips a JSON value', () => {
    const value = { gatewayUrl: 'https://gw.example', apiKey: 'k', webhookSecret: 's' };
    const token = encryptJson(value);
    expect(token).not.toContain('gw.example');
    expect(decryptJson(token)).toEqual(value);
  });

  it('produces a different ciphertext each time (random IV)', () => {
    expect(encryptJson({ a: 1 })).not.toBe(encryptJson({ a: 1 }));
  });

  it('fails to decrypt tampered data', () => {
    const token = encryptJson({ a: 1 });
    const tampered = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect(() => decryptJson(tampered)).toThrow();
  });
});
