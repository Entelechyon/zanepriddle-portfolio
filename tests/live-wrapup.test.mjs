import assert from "node:assert/strict";
import test from "node:test";
import { guarantee, items, wrapEmail } from "../lib/live/wrapup-core.ts";

const model = {
  summary: ["Agreed: follow up quotes that go quiet", "v1 passed 2 of 2"],
  agreedEmail: { subject: "What we agreed today", body: "Hi there,\n\nThanks for your time today.\n\n- Two follow-ups, then stop\n\nCheers,\nZane" },
  access: ["A test inbox"], tonight: ["Finish the follow-up wording"], checkIn: ["Owner clicks through it"],
};
const built = (scope_version, status, summary = "2/2 agreed examples pass") => ({ scope_version, status, summary, pinned_url: null, preview_url: null });

test("guarantee: met only when a build passed every agreed example", () => {
  assert.equal(guarantee(0, []).met, false);
  assert.equal(guarantee(1, [built(1, "failed"), built(1, "gave-up")]).met, false);
  assert.deepEqual(guarantee(1, [built(1, "passed")]), { met: true, why: "Scope v1 passed every agreed example (2/2 agreed examples pass)." });
  const later = guarantee(2, [built(2, "running"), built(1, "passed")]);
  assert.equal(later.met, true);
  assert.match(later.why, /v2 hasn't passed yet/);
});

test("email: our greeting and sign-off, the model's own ones dropped, no other name", () => {
  const out = wrapEmail("Sam Taylor", model.agreedEmail.body);
  assert.equal(out, "Hi Sam,\n\nThanks for your time today.\n\n- Two follow-ups, then stop\n\nZane Priddle\nBuilt-In Growth\nzanepriddle.com");
  assert.match(wrapEmail("", "Body only."), /^Hi there,\n\nBody only\./);
  assert.match(wrapEmail("Sam", "Thanks for today.\nSee you tomorrow."), /See you tomorrow\./, "a sentence starting with Thanks stays");
});

const base = { model, name: "Sam Taylor", jobSheet: "# Job sheet\n", status: "Call booked", payment: null, pendingChanges: [] };

test("list: eight items in the design's order", () => {
  const list = items({ ...base, guarantee: { met: true, why: "Scope v1 passed." } });
  assert.deepEqual(list.map((i) => i.key), ["job-sheet", "summary", "agreed-email", "payment-email", "access", "tonight", "check-in", "pipeline"]);
  assert.equal(list.find((i) => i.key === "summary").text, "- Agreed: follow up quotes that go quiet\n- v1 passed 2 of 2");
});

test("payment email only when the guarantee was met, and only with a link", () => {
  const met = { met: true, why: "Scope v1 passed." };
  const noLink = items({ ...base, guarantee: met }).find((i) => i.key === "payment-email");
  assert.equal(noLink.kind, "email");
  assert.equal(noLink.ready, false);
  const withLink = items({ ...base, guarantee: met, payment: { subject: "Your first week: payment link", body: "Hi Sam,\n\nhttps://buy.stripe.com/x" } })
    .find((i) => i.key === "payment-email");
  assert.equal(withLink.ready, true);
  const notMet = items({ ...base, guarantee: { met: false, why: "No build passed every agreed example." } });
  const pay = notMet.find((i) => i.key === "payment-email");
  assert.equal(pay.kind, "text");
  assert.match(pay.text, /owes nothing/);
  assert.equal(notMet.find((i) => i.key === "pipeline").action, "close");
});

test("pipeline: prototype when met; nothing once the pipeline has moved on", () => {
  assert.equal(items({ ...base, guarantee: { met: true, why: "" } }).at(-1).action, "prototype");
  assert.equal(items({ ...base, status: "Prototype shown", guarantee: { met: true, why: "" } }).at(-1).action, "none");
});

test("approved changes not built yet land in tonight's tasks", () => {
  const tonight = items({ ...base, guarantee: { met: true, why: "" }, pendingChanges: ["Send an SMS too"] }).find((i) => i.key === "tonight");
  assert.match(tonight.text, /- Approved change still to build: Send an SMS too/);
});
