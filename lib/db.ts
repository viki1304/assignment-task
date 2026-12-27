import { Pool, type QueryResultRow } from "pg";

// The advisory lock serialises concurrent cold starts: two simultaneous
// CREATE TABLE IF NOT EXISTS statements can otherwise collide. Postgres runs a
// multi-statement query as one transaction, so the lock is released at the end.
const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS pastes (
    id          text PRIMARY KEY,
    content     text NOT NULL,
    created_at  timestamptz NOT NULL,
    expires_at  timestamptz,
    max_views   integer CHECK (max_views >= 1),
    view_count  integer NOT NULL DEFAULT 0
  );
`;

let pool: Pool | undefined;
let schemaReady: Promise<unknown> | undefined;

function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 10_000 });
    // An idle client losing its connection must not crash the process.
    pool.on("error", (err) => console.error("idle postgres client error", err));
  }
  return pool;
}

export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []) {
  const db = getPool();
  // Runs once per server instance; reset on failure so the next request retries.
  schemaReady ??= db.query(SCHEMA).catch((err) => {
    schemaReady = undefined;
    throw err;
  });
  await schemaReady;
  return db.query<T>(text, params);
}
