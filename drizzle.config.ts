import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// Migrations/schema sync run over the DIRECT (non-pooled) Neon connection.
config({ path: '.env.local' });

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DB_URL_DIRECT ?? process.env.DB_URL ?? '',
  },
});
