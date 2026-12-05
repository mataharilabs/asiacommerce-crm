import { config } from 'dotenv';

// `.env.test` (gitignored) holds local test overrides — chiefly a DB_URL that
// points at a throwaway database. `.env.local` fills in the rest. In CI neither
// file exists and the workflow provides the env directly. dotenv does not
// override already-set vars, so precedence is: process.env > .env.test > .env.local.
config({ path: '.env.test' });
config({ path: '.env.local' });
