import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '@/lib/csv';

describe('CSV parse/serialize', () => {
  it('parses simple rows', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('handles quoted commas, escaped quotes and embedded newlines', () => {
    const csv = 'name,note\n"Budi","Hi, there"\n"Line\nbreak","say ""hi"""';
    expect(parseCsv(csv)).toEqual([
      ['name', 'note'],
      ['Budi', 'Hi, there'],
      ['Line\nbreak', 'say "hi"'],
    ]);
  });

  it('quotes fields that need it when serializing', () => {
    expect(toCsv([['a', 'b,c'], ['d', 'e"f']])).toBe('a,"b,c"\nd,"e""f"');
  });
});
