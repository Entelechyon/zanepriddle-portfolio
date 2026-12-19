// End-to-end check of stage 4, the live call page, in a real browser against a
// local Next server and Postgres. Recall, Anthropic, GitHub and ntfy are local
// stubs: nothing leaves this machine.
// Run: PIPELINE_TEST_DATABASE_URL=postgres://...@127.0.0.1/pipeline_test node tests/live-call.e2e.mjs
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
import { chromium } from "playwright";

const dbUrl = new URL(process.env.PIPELINE_TEST_DATABASE_URL || "postgres://postgres@127.0.0.1:5432/pipeline_test");
assert.ok(["127.0.0.1", "localhost"].includes(dbUrl.hostname) && dbUrl.pathname === "/pipeline_test", "Use the disposable pipeline_test database.");
const password = randomBytes(24).toString("hex");
const cronSecret = randomBytes(32).toString("hex");
const recallKey = randomBytes(32);
const recallSecret = `whsec_${recallKey.toString("base64")}`;
const port = 3415;
const base = `http://127.0.0.1:${port}`;

const draft = {
  job: "Follow up quotes that go quiet", trigger: "A quote is emailed", doneLooksLike: "Two polite follow-ups, then stop",
  mustNever: ["Chase someone who asked us to stop"], numbersToConfirm: [{ what: "Days before first follow-up", heard: "3" }],
  exceptions: ["Complaints go to the owner"], questionsToAsk: ["What happens after the second follow-up?"], missing: [], proposedChanges: [],
  cases: [
    { id: "price", message: "How much for a hot water system?", outcome: "quote-request", needsHuman: false, flags: [], why: "Plain price question" },
    { id: "stop", message: "Please stop emailing me", outcome: "stop", needsHuman: true, flags: ["stop-contact"], why: "Asked to stop" },
  ],
};
const wrapup = {
  summary: ["Job: follow up quotes that go quiet", "v1 passed every agreed example in shadow mode"],
  agreedEmail: { subject: "What we agreed today", body: "Thanks for today.\n\n- Two polite follow-ups, then stop\n- Complaints come to you" },
  access: ["A test inbox for the follow-ups"], tonight: ["Finish the follow-up wording"], checkIn: ["You click through it yourself"],
};
let draftCalls = 0;
const calls = [];
let head = "a".repeat(40), commitN = 0;
const stub = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  calls.push({ method: req.method, url: req.url, headers: req.headers, body });
  const json = (status, data) => res.writeHead(status, { "content-type": "application/json" }).end(data === undefined ? "" : JSON.stringify(data));
  const p = new URL(req.url, "http://stub").pathname;
  if (p === "/api/v1/bot/" && req.method === "POST") return json(201, { id: "bot-1" });
  if (/^\/api\/v1\/bot\/bot-1\/(start_recording|pause_recording|resume_recording|leave_call)\/$/.test(p)) return json(200, {});
  if (p.startsWith("/v1/messages")) {
    draftCalls++;
    const sent = JSON.parse(body);
    if (sent.messages[0].content.includes("Draft the after-call list.")) {
      return json(200, { id: `msg_${draftCalls}`, type: "message", role: "assistant", model: sent.model, content: [{ type: "text", text: JSON.stringify(wrapup) }],
        stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });
    }
    const later = sent.messages[0].content.includes("<scope_version>1</scope_version>");
    const out = later ? { ...draft, proposedChanges: ["Send an SMS too"] } : draft;
    return json(200, { id: `msg_${draftCalls}`, type: "message", role: "assistant", model: sent.model, content: [{ type: "text", text: JSON.stringify(out) }],
      stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } });
  }
  if (p === "/repos/Entelechyon/client-harbour-test/git/ref/heads/main") return json(200, { object: { sha: head } });
  if (p.startsWith("/repos/Entelechyon/client-harbour-test/git/commits/") && req.method === "GET") return json(200, { tree: { sha: "t".repeat(40) } });
  if (p === "/repos/Entelechyon/client-harbour-test/git/trees") return json(201, { sha: "e".repeat(40) });
  if (p === "/repos/Entelechyon/client-harbour-test/git/commits") return json(201, { sha: String(++commitN).repeat(40).slice(0, 40) });
  if (p === "/repos/Entelechyon/client-harbour-test/git/refs/heads/main") {
    head = JSON.parse(body).sha;
    return json(200, {});
  }
  if (p.endsWith("/dispatches")) return json(204);
  return json(200, {});
});
await new Promise((r) => stub.listen(0, "127.0.0.1", r));
const stubUrl = `http://127.0.0.1:${stub.address().port}`;

const db = new pg.Client({ connectionString: dbUrl.href });
await db.connect();
const server = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "dev", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DATABASE_URL: dbUrl.href, LIVE_CALL_MODE: "on",
    PIPELINE_ADMIN_PASSWORD: password, PIPELINE_SIGNING_SECRET: randomBytes(32).toString("hex"),
    LIVE_CALLBACK_SECRET: randomBytes(32).toString("hex"), LIVE_GITHUB_TOKEN: "local-stub", LIVE_GITHUB_API: stubUrl,
    LIVE_ANTHROPIC_API_KEY: "sk-local-test", LIVE_ANTHROPIC_API: stubUrl, LIVE_DRAFT_SECONDS: "20",
    RECALL_API_KEY: "recall-local", RECALL_API: stubUrl, RECALL_WEBHOOK_SECRET: recallSecret,
    LIVE_SITE_ORIGIN: base, LIVE_CRON_SECRET: cronSecret, NTFY_TOPIC: "local-test-topic", NTFY_SERVER: stubUrl,
    BLOB_READ_WRITE_TOKEN: "" },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
for (const s of [server.stdout, server.stderr]) s.on("data", (c) => { logs += c; });

const signed = (token, payload, key = recallKey) => {
  const body = JSON.stringify(payload), id = `msg_${randomUUID()}`, ts = String(Math.floor(Date.now() / 1000));
  const sig = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
  return fetch(`${base}/api/live/recall/${token}`, { method: "POST", body, headers: { "content-type": "application/json", "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": `v1,${sig}` } });
};
const said = (speaker, text) => ({ event: "transcript.data", data: { bot: { id: "bot-1" }, data: { participant: { id: 1, name: speaker }, words: text.split(" ").map((w) => ({ text: w })) } } });
const lines = async (id) => Number((await db.query("SELECT count(*) AS n FROM live_transcript WHERE entry_id=$1", [id])).rows[0].n);
const call = async (id) => (await db.query("SELECT * FROM live_calls WHERE entry_id=$1", [id])).rows[0];
const find = (pred) => calls.find(pred);

let browser;
try {
  for (let i = 0; i < 300; i++) {
    if (await fetch(`${base}/api/live/readiness`, { method: "POST" }).catch(() => null)) break;
    await sleep(200);
  }
  const id = randomUUID();
  await db.query(`INSERT INTO teardown_entries (id, request, status, next_action, due_date, triage_state)
    VALUES ($1,$2,'Call booked','First call',current_date,'ready')`,
  [id, { name: "Jo Citizen", email: "owner@example.test", website: "https://harbourtest.com.au", sell: "Plumbing", task: "Chasing quotes", source: "Google", updates: false }]);
  await db.query(`INSERT INTO live_workspaces (entry_id, repo, call_at, meeting_url, preview_alias, ready_at)
    VALUES ($1,'Entelechyon/client-harbour-test',now(),'https://meet.example/harbour','client-harbour-test-demo.vercel.app',now())`, [id]);

  browser = await chromium.launch({ executablePath: process.env.PIPELINE_TEST_CHROMIUM || undefined, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${base}/admin/pipeline`);
  await page.getByLabel("Admin password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Teardown requests · Melbourne time").waitFor();
  await page.locator(`a[href="/admin/pipeline/live/${id}"]`).click();
  await page.getByRole("heading", { name: "Live call · harbourtest.com.au" }).waitFor();
  assert.equal((await fetch(`${base}/admin/pipeline/live/${id}/state`)).status, 404, "state needs the admin cookie");

  // The notetaker joins without recording; the consent script shows.
  await page.getByRole("button", { name: "Send notetaker" }).click();
  await page.getByText("in the call, not recording").waitFor();
  const created = JSON.parse(find((c) => c.url === "/api/v1/bot/").body);
  assert.equal(created.recording_config, null);
  assert.equal(created.meeting_url, "https://meet.example/harbour");
  assert.equal(find((c) => c.url === "/api/v1/bot/").headers.authorization, "Token recall-local");
  await page.getByText("I keep the recording and transcript privately and delete them after 30 days").waitFor();

  // Before consent nothing is stored, even if Recall sends something.
  const token = (await call(id)).endpoint_token;
  assert.equal((await signed(token, said("Owner", "Hello there"))).status, 200);
  assert.equal(await lines(id), 0);

  // Consent: recording starts with transcript webhooks to this site and 72-hour retention at Recall.
  await page.getByRole("button", { name: "Consent given: start recording" }).click();
  await page.getByRole("heading", { name: "Notetaker · recording" }).waitFor();
  const startBody = JSON.parse(find((c) => c.url === "/api/v1/bot/bot-1/start_recording/").body);
  assert.deepEqual(startBody.retention, { type: "timed", hours: 72 });
  assert.deepEqual(startBody.realtime_endpoints, [{ type: "webhook", url: `${base}/api/live/recall/${token}`, events: ["transcript.data"] }]);
  assert.equal(startBody.transcript.provider.recallai_streaming.mode, "prioritize_low_latency");
  assert.ok((await call(id)).consent_at);

  // Signed lines are stored; forged ones aren't; a wrong token is a 404.
  assert.equal((await signed(token, said("Owner", "We send about 30 quotes a week ."))).status, 200);
  assert.equal((await signed(token, said("Owner", "Forged"), randomBytes(32))).status, 403);
  assert.equal((await signed("0".repeat(48), said("Owner", "Wrong call"))).status, 200);
  assert.equal(await lines(id), 1);
  // Personal details said on the call: they must never reach the model.
  assert.equal((await signed(token, said("Jo Citizen", "Call me on 0412 345 678 or jo@citizen-mail.com , we're at 12 Smith Street"))).status, 200);
  assert.equal(await lines(id), 2);

  // The draft appears from the transcript; numbers are flagged to confirm.
  await page.getByText("We send about 30 quotes a week.").waitFor();
  await page.getByText("Follow up quotes that go quiet").waitFor({ timeout: 30_000 });
  await page.getByText("Days before first follow-up: 3").waitFor();
  const draftReq = JSON.parse(find((c) => c.url.startsWith("/v1/messages")).body);
  assert.equal(draftReq.model, "claude-opus-5-5");
  assert.deepEqual(draftReq.output_config.effort, "low");
  assert.equal(draftReq.fallbacks, "default");
  assert.match(draftReq.messages[0].content, /Speaker 1: We send about 30 quotes a week\./);
  assert.match(draftReq.messages[0].content, /Speaker 2: Call me on \[phone\] or \[email\]/);
  for (const personal of ["owner@example.test", "Jo Citizen", "0412 345 678", "jo@citizen-mail.com", "12 Smith Street"]) {
    assert.ok(!draftReq.messages[0].content.includes(personal), `${personal} reached the model`);
  }
  assert.equal(calls.filter((c) => c.url.endsWith("/dispatches")).length, 0, "the draft never starts a build");

  // Paste fallback.
  await page.getByLabel("Paste or type notes (works without the notetaker)").fill("Owner says complaints always go to them.");
  await page.getByRole("button", { name: "Add notes" }).click();
  await page.getByText("Notes: Owner says complaints always go to them.").waitFor();

  // Confirm & Build: one commit with cases, lock, job sheet and proposed changes; build dispatched from it.
  await page.getByRole("button", { name: "Review scope before building" }).click();
  const casesBox = page.getByLabel("Agreed examples (the done-test)");
  await casesBox.waitFor();
  assert.match(await page.getByLabel("Job sheet").inputValue(), /\*\*Scope version:\*\* 1/);
  await casesBox.fill("[]");
  await page.getByRole("button", { name: "Confirm and build" }).click();
  await page.getByText("Not confirmed. Agree at least one example before building.").waitFor();
  assert.equal((await call(id)).scope_version, 0, "a refused confirm freezes nothing");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Review scope before building" }).click();
  await page.getByRole("button", { name: "Confirm and build" }).click();
  await page.getByText("Scope v1 frozen and the build has started.").waitFor();
  const tree = JSON.parse(find((c) => c.url.endsWith("/git/trees")).body).tree;
  const files = Object.fromEntries(tree.map((f) => [f.path, f.content]));
  assert.deepEqual(Object.keys(files).sort(), ["acceptance/LOCK.json", "acceptance/cases.json", "docs/JOB_SHEET.md", "docs/PROPOSED_CHANGES.md"]);
  const lock = JSON.parse(files["acceptance/LOCK.json"]);
  const casesSha = createHash("sha256").update(files["acceptance/cases.json"]).digest("hex");
  assert.deepEqual([lock.version, lock.cases, lock.sha256], [1, 2, casesSha]);
  assert.ok(!Object.values(files).join("").includes("owner@example.test"));
  const dispatch1 = JSON.parse(find((c) => c.url.endsWith("/dispatches")).body).client_payload;
  assert.deepEqual([dispatch1.scope_version, dispatch1.frozen_sha, dispatch1.cases_sha256, dispatch1.attempt], [1, "1".repeat(40), casesSha, 1]);
  assert.equal(JSON.parse(calls.filter((c) => c.url.endsWith("/git/refs/heads/main")).at(-1).body).force, false);

  // After Confirm, new ideas become proposed changes; Add to next build + Confirm v2 builds them.
  assert.equal((await signed(token, said("Owner", "Could it send an SMS too ?"))).status, 200);
  await page.getByText("Send an SMS too").waitFor({ timeout: 40_000 });
  await page.getByPlaceholder("Log an idea").fill("Add Xero later");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("Add Xero later").waitFor();
  await page.locator("li", { hasText: "Send an SMS too" }).getByRole("button", { name: "Add to next build" }).click();
  await page.getByText("Added to the next build.").waitFor();
  await page.getByRole("button", { name: "Review scope before building" }).click();
  await page.getByRole("button", { name: "Confirm and build" }).click();
  await page.getByText("Scope v2 frozen and the build has started.").waitFor();
  const dispatch2 = JSON.parse(calls.filter((c) => c.url.endsWith("/dispatches")).at(-1).body).client_payload;
  assert.equal(dispatch2.scope_version, 2);
  assert.match(dispatch2.note, /Approved changes for scope v2:\n- Send an SMS too/);
  const changes = JSON.parse(calls.filter((c) => c.url.endsWith("/git/trees")).at(-1).body).tree.find((f) => f.path === "docs/PROPOSED_CHANGES.md").content;
  assert.match(changes, /\*\*Built\*\* \(v2\): Send an SMS too/);
  assert.match(changes, /\*\*Proposed\*\*: Add Xero later/);
  assert.deepEqual((await db.query("SELECT version FROM live_scopes WHERE entry_id=$1 ORDER BY version", [id])).rows.map((r) => r.version), [1, 2]);

  // Recording retention and marketing permission.
  await page.getByText("(30 days)").waitFor();
  await page.getByRole("button", { name: "Client agreed: keep 12 months" }).click();
  await page.getByText("Recording kept for 12 months from the call.").waitFor();
  await page.getByRole("button", { name: "Client agreed: clips for marketing" }).click();
  await page.getByText("Marketing permission recorded.").waitFor();
  const kept = await call(id);
  assert.ok(kept.keep_until > new Date(Date.now() + 300 * 86_400_000) && kept.marketing_ok_at);

  // v1's build passed (the runner's report, stubbed). Then pause, resume and remove.
  await db.query("UPDATE live_builds SET status='passed', summary='2/2 agreed examples pass' WHERE entry_id=$1 AND scope_version=1", [id]);
  for (const [label, path] of [["Pause", "pause_recording"], ["Resume", "resume_recording"], ["Remove notetaker", "leave_call"]]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    for (let i = 0; i < 50 && !find((c) => c.url === `/api/v1/bot/bot-1/${path}/`); i++) await sleep(100);
    assert.ok(find((c) => c.url === `/api/v1/bot/bot-1/${path}/`), path);
  }
  await page.getByRole("heading", { name: "Notetaker · ended" }).waitFor();

  // After the call: the list drafts itself once the notetaker has left. Nothing is sent.
  const before = calls.length;
  await page.getByText("9 of 9 waiting for you").waitFor({ timeout: 40_000 });
  const wrapReq = JSON.parse(calls.find((c) => c.url.startsWith("/v1/messages") && c.body.includes("Draft the after-call list.")).body);
  assert.equal(wrapReq.model, "claude-opus-5-5");
  assert.equal(wrapReq.output_config.effort, "medium");
  assert.match(wrapReq.messages[0].content, /Scope v1 passed every agreed example/);
  assert.match(wrapReq.messages[0].content, /\*\*Scope version:\*\* 2/, "the newest frozen job sheet");
  for (const personal of ["owner@example.test", "Jo Citizen", "Citizen", "0412", "jo@citizen-mail.com", "Smith Street", "We send about 30 quotes", "Speaker 1"]) {
    assert.ok(!wrapReq.messages[0].content.includes(personal), `${personal} reached the model (no transcript, no personal details)`);
  }
  assert.ok(find((c) => c.url.startsWith("/local-test-topic") && c.headers.title === "After-call list ready"), "phone told");
  // A passing build alone doesn't make the fee payable: Zane answers Test 1 first.
  await page.getByText("No payment email yet: answer the first-call test above first.").waitFor();
  assert.equal(await page.locator("li", { hasText: "Pipeline update" }).getByRole("button").count(), 0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Yes: shown and passed on the call" }).click();
  await page.getByText("Recorded: Test 1 shown and passed on the call.").waitFor();
  assert.equal((await db.query("SELECT test1 FROM live_wrapups WHERE entry_id=$1", [id])).rows[0].test1, "shown");
  await page.getByText("Save the Stripe payment link on the pipeline page").waitFor();

  // Approve the email with an edit: it opens in Zane's mail app, addressed to the client.
  const email = page.locator("li", { hasText: "“What we agreed” email" });
  const box = email.getByLabel("Email");
  assert.match(await box.inputValue(), /^Hi Jo,\n\nThanks for today\./);
  await box.fill(`${await box.inputValue()}\n\nP.S. Edited by Zane.`);
  await email.getByRole("button", { name: "Approve email" }).click();
  await page.getByText("Approved. Open it in your mail app").waitFor();
  const href = await email.getByRole("link", { name: "Open in mail app" }).getAttribute("href");
  assert.ok(href.startsWith("mailto:owner%40example.test?subject=What%20we%20agreed%20today"), href);
  assert.match(decodeURIComponent(href), /P\.S\. Edited by Zane\./);

  // The pipeline moves only on Zane's approval.
  assert.equal((await db.query("SELECT status FROM teardown_entries WHERE id=$1", [id])).rows[0].status, "Call booked");
  await page.locator("li", { hasText: "Pipeline update" }).getByRole("button", { name: "Approve: mark prototype shown" }).click();
  await page.getByText("Pipeline moved to Prototype shown.").waitFor();
  assert.equal((await db.query("SELECT status FROM teardown_entries WHERE id=$1", [id])).rows[0].status, "Prototype shown");
  await page.getByText("6 of 9 waiting for you").waitFor();
  const sentOut = calls.slice(before).filter((c) => !c.url.startsWith("/v1/messages") && !c.url.startsWith("/local-test-topic"));
  assert.deepEqual(sentOut.map((c) => c.url), [], "the after-call list sends nothing anywhere");

  // The 15-minute job deletes transcripts past their keep date, not ones the client agreed to keep.
  const other = randomUUID();
  await db.query(`INSERT INTO teardown_entries (id, request, status, next_action, due_date) VALUES ($1,$2,'Call booked','x',current_date)`,
    [other, { name: "B", email: "b@example.test", website: "https://b.test", sell: "x", task: "x", source: "x", updates: false }]);
  await db.query("INSERT INTO live_calls (entry_id, endpoint_token, consent_at) VALUES ($1,$2, now() - interval '40 days')", [other, randomBytes(24).toString("hex")]);
  await db.query("INSERT INTO live_transcript (entry_id, source, text, created_at) VALUES ($1,'recall','old', now() - interval '40 days')", [other]);
  await db.query("UPDATE live_calls SET consent_at = now() - interval '40 days' WHERE entry_id=$1", [id]);
  const ran = await (await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: `Bearer ${cronSecret}` } })).json();
  assert.equal(ran.purged, 1, JSON.stringify(ran));
  assert.equal(await lines(other), 0);
  assert.ok(await lines(id) > 0, "kept: the client agreed to 12 months");

  // Past the keep date, the after-call drafts go with the transcript; the Test 1 answer and approval times stay.
  await db.query("UPDATE live_calls SET keep_until = now() - interval '1 day' WHERE entry_id=$1", [id]);
  await fetch(`${base}/api/live/readiness`, { method: "POST", headers: { authorization: `Bearer ${cronSecret}` } });
  const wrap = (await db.query("SELECT drafts, approved, test1 FROM live_wrapups WHERE entry_id=$1", [id])).rows[0];
  assert.equal(wrap.drafts, null);
  assert.equal(wrap.test1, "shown");
  assert.deepEqual(Object.keys(wrap.approved).sort(), ["agreed-email", "pipeline", "test-1"]);
  assert.ok(!JSON.stringify(wrap.approved).includes("Edited by Zane"), "edited email text deleted too");
  assert.equal(await lines(id), 0);
  await page.getByText("The drafted text was deleted with the call").waitFor();

  assert.deepEqual(errors, []);
  console.log("live call: all checks passed");
} catch (error) {
  console.error(logs.slice(-3000));
  throw error;
} finally {
  await browser?.close();
  server.kill();
  stub.close();
  await db.end();
}
