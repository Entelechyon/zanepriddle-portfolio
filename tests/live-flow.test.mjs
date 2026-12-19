import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import { afterReport, maxAttempts, parseReport, signatureOk } from "../lib/live/flow.ts";

const id = randomUUID();
const build = (over = {}) => ({ id, attempt: 1, status: "running", start_ref: "a".repeat(40), scope_version: 1, ...over });
const report = (over = {}) => parseReport({
  build_id: id, attempt: 1, status: "failed", summary: "11 of 12 cases pass.", log: "FAIL  refund ...", tampered: "",
  branch: `build/${id}-1`, sha: "b".repeat(40), preview_url: "", pinned_url: "", run_url: "https://github.com/x/y/actions/runs/1", ...over,
});

test("signature: right secret passes, anything else fails", () => {
  const secret = "s".repeat(40), body = '{"a":1}';
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(signatureOk(body, sig, secret), true);
  assert.equal(signatureOk(body + " ", sig, secret), false);
  assert.equal(signatureOk(body, sig, "short"), false);
  assert.equal(signatureOk(body, null, secret), false);
  assert.equal(signatureOk(body, "zz", secret), false);
});

test("reports are checked before anything is stored", () => {
  assert.equal(parseReport({ ...report(), status: "maybe" }), null);
  assert.equal(parseReport({ ...report(), attempt: 4 }), null);
  assert.equal(parseReport({ ...report(), branch: "main" }), null);
  assert.equal(report({ preview_url: "javascript:alert(1)" }).preview_url, "");
});

test("a failed attempt retries from its own branch with the failures", () => {
  const step = afterReport(build(), report());
  assert.equal(step.kind, "record");
  assert.equal(step.status, "failed");
  assert.deepEqual([step.retry.attempt, step.retry.startRef], [2, `build/${id}-1`]);
  assert.match(step.retry.note, /FAIL {2}refund/);
  assert.equal(step.notice, undefined);
});

test("a build that stopped early retries from where it started", () => {
  const step = afterReport(build(), report({ status: "build-error", branch: "" }));
  assert.equal(step.retry.startRef, "a".repeat(40));
  assert.match(step.retry.note, /stopped before finishing/);
});

test("the last failed attempt gives up and keeps the pinned preview", () => {
  const step = afterReport(build({ attempt: maxAttempts }), report({ attempt: maxAttempts }));
  assert.equal(step.status, "gave-up");
  assert.equal(step.retry, undefined);
  assert.match(step.notice.message, /last verified preview stays up/);
});

test("a pass notifies with the pinned preview and the shadow-mode line", () => {
  const step = afterReport(build(), report({ status: "passed", summary: "12 of 12 cases pass.", pinned_url: "https://demo.example.test" }));
  assert.equal(step.status, "passed");
  assert.equal(step.notice.click, "https://demo.example.test");
  assert.match(step.notice.message, /12 of 12 cases pass\. Shadow mode\. No customer messages sent\./);
});

test("tampering is reported to Zane", () => {
  const step = afterReport(build(), report({ status: "passed", tampered: "acceptance/cases.json" }));
  assert.match(step.notice.message, /protected files.*acceptance\/cases\.json/);
});

test("deploy failures don't burn a repair attempt", () => {
  const step = afterReport(build(), report({ status: "deploy-error" }));
  assert.equal(step.status, "deploy-error");
  assert.equal(step.retry, undefined);
});

test("stale or repeated reports are ignored", () => {
  assert.equal(afterReport(build({ attempt: 2 }), report()).kind, "ignore");
  assert.equal(afterReport(build({ status: "passed" }), report({ status: "passed" })).kind, "ignore");
});
