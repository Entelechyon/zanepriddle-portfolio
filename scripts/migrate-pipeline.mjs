import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

if (process.argv[2] !== "--apply" || !process.env.DATABASE_URL) {
  throw new Error("Set DATABASE_URL for the intended database and explicitly pass --apply.");
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
await client.connect();
try {
  const dir = new URL("../db/migrations/", import.meta.url);
  for (const name of (await readdir(dir)).filter((name) => /^\d+-.*\.sql$/.test(name)).sort()) {
    await client.query(await readFile(new URL(name, dir), "utf8"));
  }
  console.log("Client pipeline schema applied.");
} finally {
  await client.end();
}
