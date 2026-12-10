// Create the pgvector extension before drizzle-kit push, which needs it to
// create the vector(1536) column on ai_knowledge_chunks. Uses the direct
// (non-pooled) connection. Idempotent: CREATE EXTENSION IF NOT EXISTS.
import pg from 'pg';

const url = process.env.DB_URL_DIRECT || process.env.DB_URL;
if (!url) {
  console.error('ensure-pgvector: DB_URL_DIRECT/DB_URL not set');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
try {
  await client.connect();
  await client.query('CREATE EXTENSION IF NOT EXISTS vector');
  console.log('ensure-pgvector: extension ready');
} catch (err) {
  console.error('ensure-pgvector: failed —', err?.message || err);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
