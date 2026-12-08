/**
 * Normalise Indonesian numbers to E.164 (BRIEF business rule 4):
 * `08…` and `62…` both become `+62…`. Already-prefixed `+62…` is kept.
 */
export function normalizeE164(input: string): string {
  const raw = (input ?? '').trim();

  if (raw.startsWith('+')) {
    return '+' + raw.slice(1).replace(/\D/g, '');
  }

  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('0')) return '+62' + digits.slice(1);
  if (digits.startsWith('62')) return '+' + digits;

  return '+' + digits;
}
