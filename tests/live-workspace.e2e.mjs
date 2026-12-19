// End-to-end check of stage 3: a Cal.com booking makes the client workspace
// (repo from the starter, Vercel project, sealed secrets, briefing), and the
// readiness check runs before the call. GitHub, Vercel, Anthropic and ntfy are
// local stubs: nothing leaves this machine.
// Run: PIPELINE_TEST_DATABASE_URL=postgres://...@127.0.0.1/pipeline_test node tests/live-workspace.e2e.mjs
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import sodium from "libsodium-wrappers";

const dbUrl = new URL(process.env.PIPELINE_TEST_DATABASE_URL || "postgres://postgres@127.0.0.1:5432/pipeline_test");
assert.ok(["127.0.0.1", "localhost"].includes(dbUrl.hostname) && dbUrl.pathname === "/pipeline_test", "Use the disposable pipeline_test database.");
const calSecret = randomBytes(32).toString("hex");
const cronSecret = randomBytes(32).toString("hex");
const port = 3414;
const base = `http://127.0.0.1:${port}`;

await sodium.ready;
const keys = sodium.crypto_box_keypair();
const b64 = (bytes) => sodium.to_base64(bytes, sodium.base64_variants.ORIGINAL);

// A small stateful GitHub + Vercel + Anthropic + ntfy.
const repos = new Map(); // full name -> { files: Map, secrets: Map, vars: Map }
const projects = new Map();
const calls = [];
const starterSheet = "# Job sheet\n\n**Client:**\n**Date of first session:**\n\n## 1. The job\nOne sentence. What triggers it, and what \"done\" looks like.\n";
const stub = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  calls.push({ method: req.method, url: req.url, headers: req.headers, body });
  const json = (status, data) => res.writeHead(status, { "content-type": "application/json" }).end(data === undefined ? "" : JSON.stringify(data));
  const url = new URL(req.url, "http://stub");
  const p = url.pathname;
  let m;
  if (p === "/repos/Entelechyon/built-in-growth-starter/generate" && req.method === "POST") {
    const { owner, name, private: priv } = JSON.parse(body);
    assert.equal(priv, true);
    const full = `${owner}/${name}`;
    if (repos.has(full)) return json(422, { message: "exists" });
    repos.set(full, { files: new Map([["docs/JOB_SHEET.md", starterSheet]]), secrets: new Map(), vars: new Map() });
    return json(201, { full_name: full });
  }
  if ((m = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(p))) {
    const repo = repos.get(m[1]);
    const rest = m[2] ?? "";
    if (!repo) return json(404, { message: "Not Found" });
    if (!rest) return json(200, { full_name: m[1] });
    let f;
    if ((f = /^\/contents\/(.+)$/.exec(rest))) {
      const path = f[1];
      if (req.method === "GET") return repo.files.has(path) ? json(200, { content: Buffer.from(repo.files.get(path)).toString("base64"), sha: `sha-${repo.files.get(path).length}` }) : json(404, {});
      const put = JSON.parse(body);
      if (repo.files.has(path) && put.sha !== `sha-${repo.files.get(path).length}`) return json(409, {});
      repo.files.set(path, Buffer.from(put.content, "base64").toString("utf8"));
      return json(200, {});
    }
    if (rest === "/actions/secrets/public-key") return json(200, { key: b64(keys.publicKey), key_id: "k1" });
    if ((f = /^\/actions\/secrets\/(\w+)$/.exec(rest)) && req.method === "PUT") {
      const { encrypted_value, key_id } = JSON.parse(body);
      assert.equal(key_id, "k1");
      repo.secrets.set(f[1], sodium.to_string(sodium.crypto_box_seal_open(sodium.from_base64(encrypted_value, sodium.base64_variants.ORIGINAL), keys.publicKey, keys.privateKey)));
      return json(201);
    }
    if (rest === "/actions/secrets") return json(200, { secrets: [...repo.secrets.keys()].map((name) => ({ name })) });
    if ((f = /^\/actions\/variables\/(\w+)$/.exec(rest)) && req.method === "PATCH") {
      if (!repo.vars.has(f[1])) return json(404, {});
      repo.vars.set(f[1], JSON.parse(body).value);
      return json(204);
    }
    if (rest === "/actions/variables" && req.method === "POST") {
      const v = JSON.parse(body);
      repo.vars.set(v.name, v.value);
      return json(201);
    }
    if (rest === "/actions/variables") return json(200, { variables: [...repo.vars].map(([name, value]) => ({ name, value })) });
    if (rest === "/actions/workflows/verify.yml/runs") return json(200, { workflow_runs: [{ conclusion: "success", html_url: "https://github.com/x/runs/1" }] });
  }
  if ((m = /^\/v9\/projects\/(.+)$/.exec(p))) {
    const project = projects.get(decodeURIComponent(m[1])) ?? [...projects.values()].find((x) => x.id === decodeURIComponent(m[1]));
    return project ? json(200, project) : json(404, {});
  }
  if (p === "/v11/projects" && req.method === "POST") {
    const { name } = JSON.parse(body);
    const project = { id: `prj_${name}`, name, accountId: "team_local", env: {} };
    projects.set(name, project);
    return json(200, project);
  }
  if ((m = /^\/v10\/projects\/([^/]+)\/env$/.exec(p))) {
    const project = [...projects.values()].find((x) => x.id === m[1]);
    const env = JSON.parse(body);
    project.env[env.key] = env.value;
    return json(201, {});
  }
  if (p === "/v1/models") return req.headers["x-api-key"] === "sk-local-test" ? json(200, { data: [] }) : json(401, {});
  return json(200, {});
});
await new Promise((r) => stub.listen(0, "127.0.0.1", r));
const stubUrl = `http://127.0.0.1:${stub.address().port}`;

const db = new pg.Client({ connectionString: dbUrl.href });
await db.connect();
const server = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DATABASE_URL: dbUrl.href, LIVE_CALL_MODE: "on",
    LIVE_CALLBACK_SECRET: randomBytes(32).toString("hex"), LIVE_GITHUB_TOKEN: "local-stub", LIVE_GITHUB_API: stubUrl,
    LIVE_VERCEL_TOKEN: "local-vercel", LIVE_VERCEL_API: stubUrl, LIVE_ANTHROPIC_API_KEY: "sk-local-test", LIVE_ANTHROPIC_API: stubUrl,
    LIVE_CLAUDE_CODE_OAUTH_TOKEN: "", CALCOM_WEBHOOK_SECRET: calSecret, LIVE_CRON_SECRET: cronSecret,
    NTFY_TOPIC: "local-test-topic", NTFY_SERVER: stubUrl },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
for (const s of [server.stdout, server.stderr]) s.on("data", (c) => { logs += c; });

const cal = (payload, sig) => {
  const body = JSON.stringify(payload);
  return fetch(`${base}/api/live/calcom`, { method: "POST", body,
    headers: { "content-type": "application/json", "x-cal-signature-256": sig ?? createHmac("sha256", calSecret).update(body).digest("hex") } });
};
const workspace = async (id) => (await db.query("SELECT * FROM live_workspaces WHERE entry_id=$1", [id])).rows[0];

try {
  for (let i = 0; i < 300; i++) {
    const r = await fetch(`${base}/api/live/readiness`, { method: "POST" }).catch(() => null);
    if (r) break;
    await sleep(200);
  }
  const id = randomUUID();
  const email = `owner-${id.slice(0, 6)}@example.test`;
  await db.query(`INSERT INTO teardown_entries (id, request, status, next_action, due_date, triage_state, triage_fit, triage_first_fix)
    VALUES ($1,$2,'Teardown sent','Wait for booking',current_date,'ready','Good fit: quotes go quiet.','Quote follow-ups')`,
  [id, { name: "Test Owner", email, website: "https://www.harbourtest.com.au", sell: "Plumbing", task: "Chasing quotes", source: "Google", updates: false }]);
  const start = new Date(Date.now() + 35 * 60_000).toISOString();
  const booking = { triggerEvent: "BOOKING_CREATED", payload: { uid: `bk-${id}`, startTime: start,
    attendees: [{ email: email.toUpperCase() }], metadata: { videoCallUrl: "https://meet.example/harbour" } } };

  // Bad signatures and strangers' bookings change nothing.
  const bad = await cal(booking, "0".repeat(64));
  assert.equal(bad.status, 403, logs.slice(-3000));
  let res = await cal({ ...booking, payload: { ...booking.payload, uid: "other", attendees: [{ email: "nobody@example.test" }] } });
  assert.deepEqual(await res.json(), { ok: true, matched: false });

  // The booking matches the entry: call saved, status moves on, workspace made in the background.
  res = await cal(booking);
  assert.equal(res.status, 200, logs.slice(-2000));
  assert.deepEqual(await res.json(), { ok: true, matched: true });
  assert.equal((await db.query("SELECT status FROM teardown_entries WHERE id=$1", [id])).rows[0].status, "Call booked");
  let ws;
  for (let i = 0; i < 100; i++) {
    ws = await workspace(id);
    if (ws?.steps?.docs) break;
    await sleep(200);
  }
  assert.ok(ws?.steps?.docs, `workspace steps: ${JSON.stringify(ws?.steps)}\n${logs.slice(-2000)}`);
  const name = `client-harbourtest-${id.replace(/-/g, "").slice(0, 4)}`;
  const full = `Entelechyon/${name}`;
  assert.equal(ws.repo, full);
  assert.equal(ws.meeting_url, "https://meet.example/harbour");
  assert.equal(ws.call_at.toISOString(), start);
  for (const step of ["repo", "vercel", "secrets", "docs"]) assert.equal(ws.steps[step].ok, true, `${step}: ${ws.steps[step].detail}`);
  assert.match(ws.steps.secrets.detail, /API key only/);
  assert.ok(ws.ready_at, "ready");

  const repo = repos.get(full);
  assert.equal(repo.secrets.get("ANTHROPIC_API_KEY"), "sk-local-test", "secret sealed with the repo key");
  assert.equal(repo.secrets.get("VERCEL_TOKEN"), "local-vercel");
  assert.ok(!repo.secrets.has("CLAUDE_CODE_OAUTH_TOKEN"), "empty secrets aren't copied");
  assert.deepEqual([repo.vars.get("VERCEL_PROJECT_ID"), repo.vars.get("VERCEL_ORG_ID"), repo.vars.get("PREVIEW_ALIAS")],
    [`prj_${name}`, "team_local", `${name}-demo.vercel.app`]);
  assert.equal(repo.vars.get("LIVE_CALLBACK_URL"), "https://zanepriddle.com/api/live/build-callback");
  assert.equal(projects.get(name).env.JOB_MODE, "shadow");
  const everything = [...repo.files.values()].join("\n");
  assert.match(repo.files.get("docs/BRIEFING.md"), /Chasing quotes/);
  assert.ok(repo.files.get("docs/JOB_SHEET.md").startsWith("<!-- DRAFT"));
  assert.ok(!everything.includes("Test Owner") && !everything.includes("@"), "no name or email in the repo");

  // Making it again is safe: same repo, nothing duplicated, a confirmed job sheet isn't touched.
  repo.files.set("docs/JOB_SHEET.md", "# Job sheet\n\n**Client:** confirmed on the call\n");
  const generates = calls.filter((c) => c.url.endsWith("/generate")).length;
  res = await cal({ ...booking, triggerEvent: "BOOKING_RESCHEDULED" });
  assert.deepEqual(await res.json(), { ok: true, matched: true });
  for (let i = 0; i < 100; i++) {
    if (calls.filter((c) => c.url.endsWith("/generate")).length > generates || (await workspace(id)).updated_at > ws.updated_at) break;
    await sleep(200);
  }
  await sleep(1500);
  assert.equal(repo.files.get("docs/JOB_SHEET.md"), "# Job sheet\n\n**Client:** confirmed on the call\n");
  assert.equal(repos.size, 1);

  // Readiness: only with the cron secret; checks the call due in 35 minutes and tells Zane's phone.
  assert.equal((await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: "Bearer wrong" } })).status, 404);
  res = await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: `Bearer ${cronSecret}` } });
  const ran = await res.json();
  assert.ok(ran.results.some((r) => r.id === id && r.ready), JSON.stringify(ran));
  ws = await workspace(id);
  assert.equal(ws.readiness.length, 6);
  assert.ok(ws.readiness.every((c) => c.ok), JSON.stringify(ws.readiness));
  const push = calls.filter((c) => c.url === "/local-test-topic").at(-1);
  assert.match(push.headers.title, /harbourtest\.com\.au: all ready/);

  // Checked once an hour, not every 15 minutes.
  res = await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: `Bearer ${cronSecret}` } });
  assert.ok(!(await res.json()).results.some((r) => r.id === id));

  // A broken key shows up as not ready, with high priority.
  repo.secrets.delete("VERCEL_TOKEN");
  await db.query("UPDATE live_workspaces SET readiness_at=NULL WHERE entry_id=$1", [id]);
  res = await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: `Bearer ${cronSecret}` } });
  assert.ok((await res.json()).results.some((r) => r.id === id && !r.ready));
  const warn = calls.filter((c) => c.url === "/local-test-topic").at(-1);
  assert.match(warn.headers.title, /1 not ready/);
  assert.equal(warn.headers.priority, "4"); // ntfy "high"
  assert.match(warn.body, /missing VERCEL_TOKEN/);
  console.log("live workspace: all checks passed");
} finally {
  server.kill();
  stub.close();
  await db.end();
}
