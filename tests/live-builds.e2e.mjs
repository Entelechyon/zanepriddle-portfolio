// End-to-end check of the build report loop against a local Next server and a
// disposable local Postgres. GitHub and ntfy are local stubs: nothing leaves
// this machine. Run: PIPELINE_TEST_DATABASE_URL=postgres://...@127.0.0.1/pipeline_test node tests/live-builds.e2e.mjs
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";

const dbUrl = new URL(process.env.PIPELINE_TEST_DATABASE_URL || "postgres://postgres@127.0.0.1:5432/pipeline_test");
assert.ok(["127.0.0.1", "localhost"].includes(dbUrl.hostname) && dbUrl.pathname === "/pipeline_test", "Use the disposable pipeline_test database.");
const secret = randomBytes(32).toString("hex");
const port = 3413;
const base = `http://127.0.0.1:${port}`;

// Stubs for GitHub's dispatch endpoint and ntfy.
const calls = [];
const stub = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  calls.push({ method: req.method, url: req.url, headers: req.headers, body });
  res.writeHead(req.url.includes("/dispatches") ? 204 : 200).end();
});
await new Promise((r) => stub.listen(0, "127.0.0.1", r));
const stubUrl = `http://127.0.0.1:${stub.address().port}`;

const db = new pg.Client({ connectionString: dbUrl.href });
await db.connect();
const server = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DATABASE_URL: dbUrl.href, LIVE_CALL_MODE: "on",
    LIVE_CALLBACK_SECRET: secret, LIVE_GITHUB_TOKEN: "local-stub", LIVE_GITHUB_API: stubUrl,
    NTFY_TOPIC: "local-test-topic", NTFY_SERVER: stubUrl },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
for (const s of [server.stdout, server.stderr]) s.on("data", (c) => { logs += c; });

const post = (body, sig) => fetch(`${base}/api/live/build-callback`, {
  method: "POST", headers: { "content-type": "application/json", "x-build-signature": sig ?? createHmac("sha256", secret).update(body).digest("hex") }, body,
});

try {
  for (let i = 0; i < 300; i++) {
    const r = await fetch(`${base}/api/live/build-callback`, { method: "POST", body: "{}" }).catch(() => null);
    if (r) break;
    await sleep(200);
  }
  const id = randomUUID();
  const frozen = "f".repeat(40);
  await db.query(`INSERT INTO live_builds (id, repo, scope_version, frozen_sha, cases_sha256, start_ref)
    VALUES ($1,'example/client-harbour',1,$2,$3,$2)`, [id, frozen, "c".repeat(64)]);
  const report = (over) => JSON.stringify({ build_id: id, attempt: 1, status: "failed", summary: "11 of 12 cases pass.",
    log: "FAIL  refund  Complaints go to the owner", tampered: "", branch: `build/${id}-1`, sha: "b".repeat(40),
    preview_url: "", pinned_url: "", run_url: "https://github.com/example/client-harbour/actions/runs/1", ...over });

  // Unsigned and badly signed reports are refused.
  assert.equal((await post(report({}), "0".repeat(64))).status, 403);

  // Attempt 1 fails: stored, and attempt 2 is dispatched from attempt 1's branch.
  let res = await post(report({}));
  assert.equal(res.status, 200, logs.slice(-2000));
  assert.equal((await res.json()).step, "failed");
  const dispatch = calls.find((c) => c.url === "/repos/example/client-harbour/dispatches");
  assert.ok(dispatch, "repair dispatched");
  const payload = JSON.parse(dispatch.body);
  assert.equal(payload.event_type, "build");
  assert.deepEqual([payload.client_payload.attempt, payload.client_payload.start_ref, payload.client_payload.frozen_sha],
    [2, `build/${id}-1`, frozen]);
  assert.match(payload.client_payload.note, /FAIL {2}refund/);
  let row = (await db.query("SELECT * FROM live_builds WHERE id=$1", [id])).rows[0];
  assert.deepEqual([row.attempt, row.status], [2, "running"]);

  // The same report again changes nothing.
  res = await post(report({}));
  assert.equal((await res.json()).step, "ignored");
  assert.equal(calls.filter((c) => c.url.includes("/dispatches")).length, 1);

  // Attempt 2 passes: recorded with the pinned preview, and Zane's phone is told.
  res = await post(report({ attempt: 2, status: "passed", summary: "12 of 12 cases pass.", branch: `build/${id}-2`,
    preview_url: "https://client-harbour-abc.vercel.app", pinned_url: "https://harbour-demo.vercel.app" }));
  assert.equal((await res.json()).step, "passed");
  row = (await db.query("SELECT * FROM live_builds WHERE id=$1", [id])).rows[0];
  assert.deepEqual([row.status, row.pinned_url, Boolean(row.finished_at)], ["passed", "https://harbour-demo.vercel.app", true]);
  const push = calls.find((c) => c.url === "/local-test-topic");
  assert.ok(push, "phone notified");
  assert.equal(push.headers.title, "Prototype ready");
  assert.equal(push.headers.click, "https://harbour-demo.vercel.app");
  assert.match(push.body, /12 of 12 cases pass\. Shadow mode\. No customer messages sent\./);
  console.log("live build loop: all checks passed");
} finally {
  server.kill();
  stub.close();
  await db.end();
}
