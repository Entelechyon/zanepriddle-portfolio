import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile, readdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import pg from "pg";

const dbUrl = new URL(process.env.PIPELINE_TEST_DATABASE_URL || "postgres://postgres@127.0.0.1:5432/pipeline_test");
assert.ok(["127.0.0.1", "localhost"].includes(dbUrl.hostname) && dbUrl.pathname === "/pipeline_test",
  "Use a fresh, disposable, loopback Postgres database named pipeline_test.");
const scratch = await mkdtemp(path.join(tmpdir(), "big-pipeline-test-"));
const log = path.join(scratch, "provider.ndjson");
const base = "http://127.0.0.1:" + (process.env.PIPELINE_TEST_PORT || "3412");
const password = randomBytes(32).toString("hex");
const signingSecret = randomBytes(32).toString("hex");
const db = new pg.Client({ connectionString: dbUrl.href });
let server, browser, logs = "";
const useBuild = process.env.PIPELINE_TEST_USE_BUILD === "1";

async function eventually(fn, attempts = 100) {
  for (let i = 0; i < attempts; i++) {
    const value = await fn();
    if (value) return value;
    await sleep(100);
  }
  throw new Error("Timed out waiting for pipeline state");
}
const events = async () => (await readFile(log, "utf8").catch(() => ""))
  .trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
const allMail = async () => (await events()).filter((event) => event.type === "resend");
const byKind = async (id, kind) => (await allMail()).find((item) => item.key === `pipeline/${id}/${kind}`);
const row = async (id) => (await db.query("SELECT *, teardown_week::text AS week FROM teardown_entries WHERE id=$1", [id])).rows[0];
const lookupLink = (text, label) => text.split("\n").find((line) => line.startsWith(label)).slice(label.length);
const data = (i, other = {}) => ({
  name: `Fictional business ${i}`, email: `buyer-${i}@example.test`, website: "example.test",
  sell: "Kayak rentals", task: "Following up outstanding quotes", source: "Website enquiries", requestId: randomUUID(), ...other,
});
const submit = (item) => fetch(base + "/api/teardown", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item),
});
async function start(ai = true, contact = "owner@example.test", mode = "test") {
  logs = "";
  server = spawn(process.execPath, ["--import", "./tests/provider-stub.mjs",
    "./node_modules/next/dist/bin/next", useBuild ? "start" : "dev",
    "-H", "127.0.0.1", "-p", new URL(base).port], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: dbUrl.href, RESEND_API_KEY: "local-stub", KIT_API_KEY: "must-not-be-called",
      ANTHROPIC_API_KEY: ai ? "local-stub" : "", PIPELINE_EMAIL_MODE: mode, PIPELINE_TEST_ORIGIN: base,
      PIPELINE_TEST_LOG: log, PIPELINE_ADMIN_PASSWORD: password, PIPELINE_SIGNING_SECRET: signingSecret,
      CALCOM_BOOKING_URL: "https://cal.example.test/fake", TEARDOWN_TO_EMAIL: contact },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => { logs += chunk; });
  await eventually(async () => (await fetch(base + "/admin/pipeline").catch(() => null))?.ok, 250);
}
async function stop() {
  if (server && server.exitCode === null) {
    const exit = once(server, "exit");
    server.kill("SIGTERM");
    await exit;
  }
}
async function signIn(page) {
  await page.goto(base + "/admin/pipeline");
  await page.getByLabel("Admin password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Teardown requests · Melbourne time").waitFor();
}
try {
  await db.connect();
  assert.equal((await db.query("SELECT to_regclass('teardown_entries') AS existing")).rows[0].existing, null,
    "Refusing to reuse an existing pipeline table. Create a fresh pipeline_test database.");
  const migrations = (await readdir("db/migrations")).filter((f) => /^\d+-.*\.sql$/.test(f)).sort();
  for (const file of migrations) await db.query(await readFile(`db/migrations/${file}`, "utf8"));
  for (const file of migrations.filter((f) => f >= "003")) await db.query(await readFile(`db/migrations/${file}`, "utf8")); // repeatable
  await start();
  browser = await chromium.launch({ executablePath: process.env.PIPELINE_TEST_CHROMIUM || undefined, args: ["--no-sandbox"] });
  const anon = await (await browser.newContext()).newPage();
  const admin = await (await browser.newContext()).newPage();

  // Enter through the actual public form, not a database fixture.
  const example = data("main");
  await anon.goto(base + "/teardown");
  await anon.locator("input[name=name]").fill(example.name);
  await anon.locator("input[name=email]").fill(example.email);
  await anon.locator("input[name=website]").fill(example.website);
  for (const key of ["sell", "task", "source"]) await anon.locator(`textarea[name=${key}]`).fill(example[key]);
  await anon.locator("input[name=updates]").check();
  await anon.getByRole("button", { name: "Send my request" }).click();
  await anon.waitForURL("**/thanks");
  const entryId = (await db.query("SELECT id FROM teardown_entries WHERE request->>'email'=$1", [example.email])).rows[0].id;
  await eventually(async () => (await row(entryId)).triage_state === "ready");
  assert.match((await row(entryId)).triage_first_fix, /quote follow-up/);
  const alert = await byKind(entryId, "alert");
  assert.match(alert.payload.text, /Yes, ticked the box/);
  assert.match((await byKind(entryId, "confirmation")).payload.text, /Thanks for sending this through/);
  const accept = lookupLink(alert.payload.text, "Accept: ");
  const decline = lookupLink(alert.payload.text, "Not a fit: ");
  const scan = await anon.goto(accept);
  assert.match(scan.headers()["cache-control"], /no-store/);
  assert.equal(scan.headers()["referrer-policy"], "no-referrer");
  await anon.getByLabel("Admin password").waitFor();
  assert.equal((await row(entryId)).status, "New");
  await anon.goto(base + "/admin/pipeline");
  assert.equal(await anon.getByText(example.email).count(), 0);
  await signIn(admin);
  await admin.goto(accept);
  assert.equal((await row(entryId)).status, "New");
  await admin.getByRole("button", { name: "Confirm acceptance" }).click();
  await admin.getByText("Decision saved and email accepted by Resend.").waitFor();
  assert.equal((await row(entryId)).status, "Accepted");
  const accepted = await byKind(entryId, "accepted");
  assert.match(accepted.payload.text, /week starting Monday/);
  await admin.goto(decline); // stale opposite decision cannot change outcome
  await admin.getByText("This request cannot be acted on from this link.").waitFor();
  assert.equal(await byKind(entryId, "declined"), undefined);

  const questionnaire = accepted.payload.text.split("\n").find((line) => line.startsWith(base + "/teardown/questionnaire"));
  await anon.goto(questionnaire);
  await anon.locator("textarea[name=whyNow]").fill("Quotes are piling up.");
  await anon.locator("textarea[name=tried]").fill("A shared spreadsheet.");
  await anon.getByRole("button", { name: "Send my answers" }).click();
  await anon.getByText("Thanks, your answers are saved.").waitFor();
  assert.equal((await row(entryId)).status, "Teardown queued");
  assert.equal((await row(entryId)).questionnaire.whyNow, "Quotes are piling up.");
  await admin.goto(base + "/admin/pipeline");
  await admin.locator("input[name=video]").fill("https://video.example.test/ambiguous-send");
  // The send form starts from the AI draft: fix, three improvements and the one-week build.
  assert.equal(await admin.locator("textarea[name=fix]").inputValue(), "Make a quote follow-up list.");
  assert.equal(await admin.locator("input[name=improvement3]").inputValue(), "A dashboard of open quotes");
  assert.equal(await admin.locator("textarea[name=friday]").inputValue(), "one list of open quotes with follow-up dates");
  await admin.getByRole("button", { name: "Email the review" }).click();
  await admin.getByText("For the week, fill in both lines or leave both empty.").waitFor();
  assert.equal((await row(entryId)).video_url, null);
  await admin.locator("input[name=video]").fill("https://video.example.test/ambiguous-send");
  await admin.locator("textarea[name=fix]").fill("Give every quote a follow-up date when it's sent, because most go quiet unchased.");
  await admin.locator("textarea[name=friday]").fill("By Friday you'd have one list of open quotes, each with a follow-up date.");
  await admin.locator("textarea[name=proof]").fill("put three of your past quotes through a working version together");
  await admin.getByRole("button", { name: "Email the review" }).click();
  try {
    await admin.getByText("Video saved. Email pending; check its delivery row.").waitFor({ timeout: 5000 });
  } catch (e) {
    console.error("Video send result:", await admin.locator("[role=status]").allTextContents());
    console.error("Video send state:", (await row(entryId)).status, Boolean((await row(entryId)).video_url));
    throw e;
  }
  assert.equal((await row(entryId)).status, "Teardown queued");
  const attempts = async () => (await events()).filter((event) =>
    event.type === "resend-attempt" && event.key === `pipeline/${entryId}/teardown`).length;
  assert.equal(await attempts(), 1);
  await stop();
  await start(true, "changed-owner@example.test");
  await admin.goto(base + "/admin/pipeline");
  await admin.getByRole("button", { name: "Retry teardown" }).click();
  await admin.getByText(/Email details changed or original details are unavailable/).waitFor();
  assert.equal(await attempts(), 1, "A changed message must not reach Resend");
  assert.equal((await row(entryId)).status, "Teardown queued");
  await stop();
  await start();
  await admin.goto(base + "/admin/pipeline");
  await admin.getByRole("button", { name: "Retry teardown" }).click();
  await admin.getByText("Email accepted by Resend.", { exact: true }).waitFor();
  assert.equal((await row(entryId)).status, "Teardown sent");
  const video = (await byKind(entryId, "teardown")).payload.text;
  assert.match(video, /https:\/\/video\.example\.test\/ambiguous-send/);
  assert.doesNotMatch(video, /cal\.example\.test/, "The review asks for a reply; the booking link comes with the scope");
  assert.match(video, /1\. The one fix I'd make first: Give every quote a follow-up date when it's sent, because most go quiet unchased\./);
  assert.match(video, /2\. Three other improvements I'd recommend:\n   - Draft replies for approval\n   - Follow up quiet quotes\n   - A dashboard of open quotes/);
  assert.match(video, /3\. What we could build together in one week: by Friday, you'd have one list of open quotes, each with a follow-up date\./);
  assert.match(video, /one question for you at the end/);
  assert.match(video, /It's A\$1,200 for the week\. On our first call, we'll put three of your past quotes through a working version together\./);
  const scopeHref = decodeURIComponent(await admin.getByRole("link", { name: "Open scope email" }).getAttribute("href"));
  assert.match(scopeHref, /https:\/\/cal\.example\.test\/fake/);
  assert.match(scopeHref, /90-minute working session/);
  assert.equal((await allMail()).filter((m) => m.key.endsWith("/teardown")).length, 1);
  await admin.getByRole("button", { name: "Mark call booked" }).click();
  await admin.getByText("Call marked booked.").waitFor();

  // Delivery stages: prototype shown, payment link, paid, week done, usage checks, retainer, closed.
  const mailBefore = (await allMail()).length;
  const step = async (name, message) => {
    await admin.getByRole("button", { name }).click();
    await admin.getByText(message, { exact: true }).waitFor();
  };
  await step("First-call test passed: prototype shown", "First-call test passed. The fee is payable: send the payment link next.");
  assert.equal((await row(entryId)).status, "Prototype shown");
  assert.ok((await row(entryId)).week_ends);
  await admin.locator("input[name=payment_link]").fill("http://not-https.example.test/pay");
  await admin.getByRole("button", { name: "Save payment link" }).click();
  await admin.getByText("Paste a valid HTTPS Stripe payment link.").waitFor();
  await admin.locator("input[name=payment_link]").fill("https://buy.stripe.example.test/fake");
  await step("Save payment link", "Payment link saved. Open the payment email, check it and send it.");
  const paymentHref = await admin.getByRole("link", { name: "Open payment email" }).getAttribute("href");
  assert.ok(paymentHref.startsWith("mailto:" + encodeURIComponent(example.email)));
  assert.match(decodeURIComponent(paymentHref), /https:\/\/buy\.stripe\.example\.test\/fake/);
  assert.equal(await admin.getByRole("button", { name: "Mark paid (checked in Stripe)" }).count(), 0);
  await step("I've sent the payment email", "Payment email recorded as sent.");
  await step("Mark paid (checked in Stripe)", "Payment recorded.");
  assert.equal((await row(entryId)).status, "Paid");
  await admin.locator("select[name=outcome]").selectOption("Assisted");
  await step("Record Friday outcome", "Friday outcome recorded. Defect fixes are covered for 14 days.");
  assert.equal((await row(entryId)).friday_outcome, "Assisted");
  assert.ok((await row(entryId)).defects_until);
  await step("Friday checks now pass: mark live", "Marked live. The 2-week usage check is due in 14 days.");
  assert.equal((await row(entryId)).friday_outcome, "Live");
  assert.match(decodeURIComponent(await admin.getByRole("link", { name: "Open 2-week check email" }).getAttribute("href")), /2 weeks since handover/);
  await step("2-week check done", "Usage check recorded.");
  await step("4-week check done", "Usage check recorded.");
  await step("Start retainer", "Retainer started. First monthly check-in is due in 30 days.");
  await step("Log monthly check-in", "Check-in logged. Next one is due in 30 days.");
  assert.equal((await row(entryId)).status, "Retainer");
  await admin.getByText("Close with a reason").click();
  await admin.locator("select[name=reason]").selectOption("Retainer ended");
  await admin.locator("input[name=note]").fill("Fictional test close");
  await step("Close this client", "Closed.");
  const closed = await row(entryId);
  assert.equal(closed.status, "Closed");
  assert.equal(closed.close_reason, "Retainer ended");
  assert.equal(closed.due_date, null);
  assert.equal((await allMail()).length, mailBefore, "Delivery steps must not send email by themselves");

  // Five parallel acceptances with one slot already occupied: four fill the first week and one rolls over.
  const extra = [data(1), data(2), data(3), data(4), data(5), data(6, { task: "triage unavailable" })];
  for (const item of extra) assert.equal((await submit(item)).status, 200);
  assert.equal((await submit(extra[0])).status, 200);
  assert.equal((await allMail()).filter((m) => m.key.startsWith(`pipeline/${extra[0].requestId}/`)).length, 2);
  assert.equal((await submit({ ...extra[0], task: "Conflicting submission" })).status, 409);
  assert.equal((await submit(data("non-test", { email: "not-a-test@example.com" }))).status, 400);
  await eventually(async () => (await row(extra[5].requestId)).triage_state === "failed");

  const tabs = await Promise.all(extra.slice(0, 5).map(() => admin.context().newPage()));
  await Promise.all(tabs.map(async (tab, i) => {
    const alert = await byKind(extra[i].requestId, "alert");
    await tab.goto(lookupLink(alert.payload.text, "Accept: "));
    await tab.getByRole("button", { name: "Confirm acceptance" }).click();
    await tab.getByText("Decision saved and email accepted by Resend.").waitFor();
  }));
  const cap = await db.query("SELECT teardown_week::text AS week, count(*)::int AS n FROM teardown_entries WHERE teardown_week IS NOT NULL GROUP BY teardown_week ORDER BY teardown_week");
  assert.deepEqual(cap.rows.map((r) => r.n), [5, 1]);
  const final = extra[5];
  await admin.goto(lookupLink((await byKind(final.requestId, "alert")).payload.text, "Not a fit: "));
  await admin.getByRole("button", { name: "Confirm not a fit" }).click();
  await admin.getByText("Decision saved and email accepted by Resend.").waitFor();
  assert.equal((await row(final.requestId)).status, "Declined");
  assert.ok(await byKind(final.requestId, "declined"));

  // Expiry and tampering are rejected without changing state.
  const acceptUrl = new URL(accept);
  const [purpose, id, , ] = acceptUrl.searchParams.get("token").split(".");
  const { createHmac } = await import("node:crypto");
  const expired = `${purpose}.${id}.${Date.now() - 1000}`;
  acceptUrl.searchParams.set("token", expired + "." + createHmac("sha256", signingSecret).update(expired).digest("base64url"));
  await admin.goto(acceptUrl.href);
  await admin.getByText("Invalid or expired decision link").waitFor();
  await admin.goto(accept + "x");
  await admin.getByText("Invalid or expired decision link").waitFor();

  await stop();
  await start(false);
  const noAi = data("no-ai");
  assert.equal((await submit(noAi)).status, 200);
  await eventually(async () => (await row(noAi.requestId)).triage_state === "skipped");
  assert.ok(await byKind(noAi.requestId, "confirmation"));
  assert.equal((await events()).filter((event) => event.type === "forbidden-kit").length, 0);

  // Automatic follow-up email off (as in production before PIPELINE_EMAIL_MODE=live):
  // decisions and the review still save, and Zane sends the emails by hand.
  // (Intake only runs in test or production, so take the two requests first.)
  const handNo = data("hand-no"), handYes = data("hand-yes");
  for (const item of [handNo, handYes]) assert.equal((await submit(item)).status, 200);
  await eventually(async () => (await row(handYes.requestId))?.triage_state === "skipped");
  await stop();
  await start(false, "owner@example.test", "off");
  const resendCount = async () => (await events()).filter((e) => e.type === "resend-attempt" || e.type === "resend").length;
  const before = await resendCount();
  const handCard = (id) => admin.locator(`article[id="${id}"]`);
  await admin.goto(base + "/admin/pipeline");
  await handCard(handNo.requestId).getByRole("button", { name: "Not a fit" }).click();
  await admin.getByText(/Marked as not a fit \(now under Declined\)\. No email went out/).waitFor();
  assert.equal((await row(handNo.requestId)).status, "Declined");
  const noMailto = await handCard(handNo.requestId).getByRole("link", { name: "Open in my mail app" }).getAttribute("href");
  assert.match(noMailto, /^mailto:buyer-hand-no%40example\.test\?subject=About%20your%20review%20request/);
  await handCard(handNo.requestId).getByRole("button", { name: "I've sent it" }).click();
  await admin.getByText("Marked as sent by you.").waitFor();
  assert.equal((await db.query("SELECT provider_id FROM teardown_mail WHERE entry_id=$1 AND kind='declined'", [handNo.requestId])).rows[0].provider_id, "sent by hand");
  assert.equal(await handCard(handNo.requestId).getByText("declined: Sent by you").count(), 1);

  await handCard(handYes.requestId).getByRole("button", { name: "Accept and reserve week" }).click();
  await admin.getByText(/Accepted, and the review week is reserved\. No email went out/).waitFor();
  assert.equal((await row(handYes.requestId)).status, "Accepted");
  const yesMailto = decodeURIComponent(await handCard(handYes.requestId).getByRole("link", { name: "Open in my mail app" }).getAttribute("href"));
  assert.match(yesMailto, /\/teardown\/questionnaire\?token=/);
  assert.equal(await handCard(handYes.requestId).getByRole("button", { name: /Retry/ }).count(), 0, "No retry while automatic email is off");
  await handCard(handYes.requestId).getByRole("button", { name: "I've sent it" }).click();
  await admin.getByText("Marked as sent by you.").waitFor();
  await handCard(handYes.requestId).getByRole("button", { name: "Queue without questionnaire" }).click();
  await admin.getByText("Teardown queued.").waitFor();
  const yesCard = handCard(handYes.requestId);
  await yesCard.getByLabel("Video URL").fill("https://video.example.test/by-hand");
  await yesCard.getByLabel("The one fix I'd make first, and why").fill("Chase every quote on day three, because most go quiet");
  await yesCard.getByRole("button", { name: "Email the review" }).click();
  await admin.getByText(/Review saved\. No email went out/).waitFor();
  assert.equal((await row(handYes.requestId)).status, "Teardown queued");
  const reviewMailto = decodeURIComponent(await handCard(handYes.requestId).getByRole("link", { name: "Open in my mail app" }).getAttribute("href"));
  assert.match(reviewMailto, /video\.example\.test\/by-hand/);
  await handCard(handYes.requestId).getByRole("button", { name: "I've sent it" }).click();
  await admin.getByText("Marked as sent by you.").waitFor();
  assert.equal((await row(handYes.requestId)).status, "Teardown sent");
  assert.equal(await resendCount(), before, "Nothing reaches Resend while automatic email is off");
  console.log("PASS: browser intake and triage, scanner-safe accept, questionnaire, changed email held, video retry without duplicates, booked status, review offer and scope email, delivery stages with Friday outcome to close, capacity race, decline, signed-link expiry/tampering, duplicate form, optional AI, and sending by hand while automatic email is off.");
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  await browser?.close();
  await stop();
  await db.end();
  await rm(scratch, { recursive: true, force: true });
}
