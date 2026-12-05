import bcrypt from 'bcryptjs';

/**
 * Laravel seeded the admin with a bcrypt hash (`$2y$`), which bcryptjs verifies
 * once normalised to the `$2b$` prefix it expects.
 */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  const normalised = hash.startsWith('$2y$') ? '$2b$' + hash.slice(4) : hash;
  return bcrypt.compare(plain, normalised);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}
