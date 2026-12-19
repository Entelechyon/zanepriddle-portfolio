import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { parseTranscriptEvent, recallSignatureOk } from "../lib/live/recall-core.ts";
import { casesJson, checkCases, emptyDraft, jobSheetText, lockJson, proposedChangesText, sha256 } from "../lib/live/scope.ts";

const key = Buffer.from("k".repeat(32));
const secret = `whsec_${key.toString("base64")}`;
const sign = (id, ts, body, k = key) => `v1,${createHmac("sha256", k).update(`${id}.${ts}.${body}`).digest("base64")}`;

test("Recall signature: right secret passes; wrong, stale or unversioned fail", () => {
  const body = '{"event":"transcript.data"}', ts = String(Math.floor(Date.now() / 1000));
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body) }, secret), true);
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: ts, signature: `v1,bad ${sign("msg_1", ts, body)}` }, secret), true, "any entry may match (rotation)");
  assert.equal(recallSignatureOk(body + " ", { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body) }, secret), false);
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body, Buffer.from("x".repeat(32))) }, secret), false);
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body).replace("v1,", "v2,") }, secret), false);
  const old = String(Math.floor(Date.now() / 1000) - 3600);
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: old, signature: sign("msg_1", old, body) }, secret), false);
  assert.equal(recallSignatureOk(body, { id: null, timestamp: ts, signature: sign("msg_1", ts, body) }, secret), false);
  assert.equal(recallSignatureOk(body, { id: "msg_1", timestamp: ts, signature: sign("msg_1", ts, body) }, "not-whsec"), false);
});

test("Recall transcript event becomes one line", () => {
  const line = parseTranscriptEvent({ event: "transcript.data", data: { bot: { id: "bot_1" }, data: {
    participant: { id: 2, name: "Owner" }, words: [{ text: "We" }, { text: "quote" }, { text: "about" }, { text: "30" }, { text: "jobs" }, { text: "." }] } } });
  assert.deepEqual(line, { botId: "bot_1", speaker: "Owner", text: "We quote about 30 jobs." });
  assert.equal(parseTranscriptEvent({ event: "transcript.partial_data", data: { data: { words: [{ text: "x" }] } } }), null);
  assert.equal(parseTranscriptEvent({ event: "transcript.data", data: { data: { words: [] } } }), null);
});

const draft = { ...emptyDraft, job: "Follow up quotes that go quiet", trigger: "A quote is sent", doneLooksLike: "Every quote gets two follow-ups",
  mustNever: ["Chase someone who said stop"], exceptions: ["Complaints"], numbersToConfirm: [{ what: "Follow-up gap", heard: "3 days" }],
  cases: [
    { id: "Price Question!", message: " How much for a hot water system? ", outcome: "quote-request", needsHuman: false, flags: [], why: "Plain price question" },
    { id: "price question", message: "Stop emailing me", outcome: "stop", needsHuman: true, flags: ["Stop Contact"], why: "Asked to stop" },
  ] };

test("cases: starter format, unique safe ids, flags only when present", () => {
  const text = casesJson(draft.cases, "2027-01-12T09:00:00+11:00");
  const cases = JSON.parse(text);
  assert.deepEqual(cases.map((c) => c.id), ["price-question", "price-question-2"]);
  assert.deepEqual(cases[0], { id: "price-question", input: { id: "price-question", receivedAt: "2027-01-12T09:00:00+11:00", message: "How much for a hot water system?" },
    expected: { outcome: "quote-request", needsHuman: false }, why: "Plain price question" });
  assert.deepEqual(cases[1].expected.flags, ["stop-contact"]);
  assert.deepEqual(checkCases(text), { ok: true, count: 2 });
});

test("cases check refuses what the starter's verifier would refuse", () => {
  assert.equal(checkCases("not json").ok, false);
  assert.match(checkCases("[]").error, /at least one/);
  assert.match(checkCases('[{"id":"a","input":{"message":"hi"},"expected":{},"why":"x"}]').error, /checks nothing/);
  assert.match(checkCases('[{"id":"a","input":{"message":"hi"},"expected":{"outcome":"x"},"why":"x"},{"id":"a","input":{"message":"hi"},"expected":{"outcome":"x"},"why":"x"}]').error, /twice/);
  assert.match(checkCases('[{"id":"a","input":{"message":"  "},"expected":{"outcome":"x"},"why":"x"}]').error, /needs an id/);
});

test("lock, job sheet and proposed changes", () => {
  const text = casesJson(draft.cases, "2027-01-12T09:00:00+11:00");
  const lock = JSON.parse(lockJson(2, text, 2, "Agreed", "2027-01-12T00:00:00.000Z"));
  assert.deepEqual(lock, { version: 2, sha256: sha256(text), cases: 2, frozenAt: "2027-01-12T00:00:00.000Z", note: "Agreed" });
  const sheet = jobSheetText(draft, "harbour.com.au", "2027-01-12", 1);
  assert.match(sheet, /\*\*Scope version:\*\* 1/);
  assert.match(sheet, /Follow-up gap: 3 days/);
  assert.match(sheet, /- Chase someone who said stop/);
  assert.match(proposedChangesText([{ text: "SMS too", status: "built", scope_version: 2 }, { text: "Xero", status: "later", scope_version: null }]), /\*\*Built\*\* \(v2\): SMS too\n- \*\*Later\*\*: Xero/);
});
