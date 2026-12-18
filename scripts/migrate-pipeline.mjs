import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.argv[2] !== "--apply" || !process.env.DATABASE_URL) {
  throw new Error("Set DATABASE_URL for the intended database and explicitly pass --apply.");
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
await client.connect();
try {
  await client.query(await readFile(new URL("../db/migrations/001-client-pipeline.sql", import.meta.url), "utf8"));
  console.log("Client pipeline schema applied.");
} finally {
  await client.end();
}
