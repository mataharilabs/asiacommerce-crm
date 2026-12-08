import { describe, expect, it } from 'vitest';
import { normalizeE164 } from '@/lib/phone';

describe('E.164 normalization (rule 4)', () => {
  it('normalizes 08… and 62… to +62…', () => {
    expect(normalizeE164('08123456789')).toBe('+628123456789');
    expect(normalizeE164('628123456789')).toBe('+628123456789');
    expect(normalizeE164('+628123456789')).toBe('+628123456789');
  });

  it('strips spaces, dashes and parentheses', () => {
    expect(normalizeE164('0812-3456-789')).toBe('+628123456789');
    expect(normalizeE164('+62 812 3456 789')).toBe('+628123456789');
    expect(normalizeE164('(0812) 3456789')).toBe('+628123456789');
  });

  it('handles empty input', () => {
    expect(normalizeE164('')).toBe('');
  });
});
