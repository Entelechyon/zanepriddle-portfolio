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

const base = { model, name: "Sam Taylor", jobSheet: "# Job sheet\n", status: "Call booked", payment: null, pendingChanges: [], test1: "shown" };

test("list: the design's eight items, with Test 1 before the payment email", () => {
  const list = items({ ...base, guarantee: { met: true, why: "Scope v1 passed." } });
  assert.deepEqual(list.map((i) => i.key), ["job-sheet", "summary", "agreed-email", "test-1", "payment-email", "access", "tonight", "check-in", "pipeline"]);
  assert.equal(list.find((i) => i.key === "summary").text, "- Agreed: follow up quotes that go quiet\n- v1 passed 2 of 2");
});

test("payment email only after Zane says Test 1 was shown, never from a green build alone", () => {
  const met = { met: true, why: "Scope v1 passed." };
  const unanswered = items({ ...base, guarantee: met, test1: null, payment: { subject: "s", body: "b" } });
  assert.equal(unanswered.find((i) => i.key === "payment-email").kind, "text", "a passing build alone shows no payment email");
  assert.equal(unanswered.at(-1).action, "none", "and doesn't move the pipeline");
  const noLink = items({ ...base, guarantee: met }).find((i) => i.key === "payment-email");
  assert.equal(noLink.kind, "email");
  assert.equal(noLink.ready, false);
  const withLink = items({ ...base, guarantee: met, payment: { subject: "Your first week: payment link", body: "Hi Sam,\n\nhttps://buy.stripe.com/x" } })
    .find((i) => i.key === "payment-email");
  assert.equal(withLink.ready, true);
  const notShown = items({ ...base, guarantee: met, test1: "not-shown", payment: { subject: "s", body: "b" } });
  assert.match(notShown.find((i) => i.key === "payment-email").text, /owes nothing/);
  assert.equal(notShown.at(-1).action, "close");
});

test("pipeline: prototype only after Test 1; nothing once the pipeline has moved on", () => {
  assert.equal(items({ ...base, guarantee: { met: true, why: "" } }).at(-1).action, "prototype");
  assert.equal(items({ ...base, status: "Prototype shown", guarantee: { met: true, why: "" } }).at(-1).action, "none");
});

test("approved changes not built yet land in tonight's tasks", () => {
  const tonight = items({ ...base, guarantee: { met: true, why: "" }, pendingChanges: ["Send an SMS too"] }).find((i) => i.key === "tonight");
  assert.match(tonight.text, /- Approved change still to build: Send an SMS too/);
});

import { nameWords, redact, speakerLabels } from "../lib/live/redact.ts";

test("redact: emails, phones, street addresses and known names go; prices, counts and dates stay", () => {
  const names = nameWords(["Jo Citizen", "Sam O'Brien (Harbour)", "Notes", "Owner"]);
  assert.equal(redact("Quotes will go out", ["Will"]), "Quotes will go out", "names match with their capital letter only");
  const text = "Jo said email jo.citizen@example.com or call 0412 345 678 / (03) 9123 4567 / +61 412 345 678. " +
    "Job at 12 Smith Street, Richmond and 4/88 Station Rd. Sam O'Brien wants it. Quotes are $1,200, about 30 a week, due 19/12/2026, 3 days.";
  const out = redact(text, names);
  for (const gone of ["jo.citizen@example.com", "0412 345 678", "9123 4567", "+61 412", "12 Smith Street", "88 Station Rd", "Jo ", "O'Brien"]) {
    assert.ok(!out.includes(gone), `${gone} should be gone: ${out}`);
  }
  for (const kept of ["$1,200", "about 30 a week", "19/12/2026", "3 days", "Richmond"]) assert.ok(out.includes(kept), `${kept} should stay: ${out}`);
  assert.deepEqual(nameWords(["Notes", "Owner", "Zane Priddle"]), [], "generic labels and Zane aren't names to hide");
  assert.equal(redact("Jordan", ["Jo"]), "Jordan", "whole words only");
});

test("speaker labels become numbers", () => {
  const map = speakerLabels([{ speaker: "Jo Citizen" }, { speaker: "Notes" }, { speaker: "Zane" }, { speaker: "Jo Citizen" }, { speaker: null }]);
  assert.deepEqual([...map.entries()], [["Jo Citizen", "Speaker 1"], ["Notes", "Notes"], ["Zane", "Speaker 2"], ["Speaker", "Speaker 3"]]);
});
