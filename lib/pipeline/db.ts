import { Pool, type PoolClient } from "pg";

// Pooler URL from the existing Vercel project's Neon integration.
let pool: Pool | undefined;
export function db() {
  if (!process.env.DATABASE_URL) throw new Error("Pipeline database is not configured");
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 5_000, statement_timeout: 8_000, application_name: "built-in-growth",
    });
    pool.on("error", () => console.error("An idle pipeline database connection was lost"));
  }
  return pool;
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
