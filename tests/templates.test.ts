import { describe, expect, it } from 'vitest';
import { applyTemplate } from '@/lib/templates';

describe('quick reply variable substitution', () => {
  it('fills {{nama}} and {{agen}}', () => {
    expect(applyTemplate('Halo {{nama}}, saya {{agen}}.', { nama: 'Budi', agen: 'Sari' })).toBe(
      'Halo Budi, saya Sari.',
    );
  });

  it('keeps unknown placeholders and tolerates spacing', () => {
    expect(applyTemplate('Hai {{ nama }} {{kota}}', { nama: 'Budi' })).toBe('Hai Budi {{kota}}');
  });
});
