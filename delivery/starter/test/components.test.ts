import assert from "node:assert/strict";
import test from "node:test";
import { addBusinessDays, classify, findExceptions, isDue, nextFollowUp, resolveItem, toQueue, waiting } from "../src/components/index.ts";

test("classify takes the first matching rule and skips rules with an unless hit", () => {
  const rules = [
    { outcome: "a", label: "A", match: [/quote/i], unless: [/how much/i] },
    { outcome: "b", label: "B", match: [/how much|quote/i] },
  ];
  assert.equal(classify("about the quote", rules, { outcome: "x", label: "X" }).outcome, "a");
  assert.equal(classify("how much is a quote", rules, { outcome: "x", label: "X" }).outcome, "b");
  const none = classify("hello", rules, { outcome: "x", label: "X" });
  assert.deepEqual([none.outcome, none.matched], ["x", null]);
});

test("exceptions catch stop and already-decided wording", () => {
  const flags = (t: string) => findExceptions(t).map((e) => e.flag);
  assert.deepEqual(flags("We've already accepted your quote. Please stop following up."), ["stop-contact", "already-decided"]);
  assert.deepEqual(flags("Don't contact me again"), ["stop-contact"]);
  assert.deepEqual(flags("Please remove me from your list"), ["stop-contact"]);
  assert.deepEqual(flags("We went with another company"), ["already-decided"]);
  assert.deepEqual(flags("I'll be talking to my solicitor"), ["legal"]);
});

test("exceptions stay quiet on ordinary messages", () => {
  for (const text of [
    "How much to fix a leaking tap?",
    "Can you follow up with the quote by Friday?",
    "Can I book for Thursday?",
    "The bus stop is out the front",
  ]) {
    assert.deepEqual(findExceptions(text), [], text);
  }
});

test("business days skip weekends and holidays", () => {
  assert.equal(addBusinessDays("2027-01-08", 1), "2027-01-11"); // Friday to Monday
  assert.equal(addBusinessDays("2027-01-22", 2, ["2027-01-26"]), "2027-01-27");
  assert.equal(addBusinessDays("2027-01-11T23:30:00+11:00", 0), "2027-01-11");
  assert.throws(() => addBusinessDays("next tuesday", 1));
});

test("follow-ups run out, and stop when told to", () => {
  const plan = { afterBusinessDays: [2, 5] };
  assert.deepEqual(nextFollowUp({ sentOn: "2027-01-11", followUpsSent: 0 }, plan), { on: "2027-01-13", number: 1 });
  assert.equal(nextFollowUp({ sentOn: "2027-01-11", followUpsSent: 2 }, plan), null);
  assert.equal(nextFollowUp({ sentOn: "2027-01-11", followUpsSent: 0, stopped: true }, plan), null);
  assert.equal(isDue({ on: "2027-01-13", number: 1 }, "2027-01-13"), true);
  assert.equal(isDue({ on: "2027-01-13", number: 1 }, "2027-01-12"), false);
});

test("approval queue holds only what needs a person, and decides once", () => {
  const input = (id: string) => ({ id, receivedAt: "2027-01-11", message: id });
  const decision = (needsHuman: boolean) => ({ outcome: "x", summary: "", nextAction: "", reason: "", needsHuman });
  const queue = toQueue([{ input: input("a"), decision: decision(true) }, { input: input("b"), decision: decision(false) }]);
  assert.deepEqual(queue.map((q) => q.id), ["a"]);
  const done = resolveItem(queue[0], "approved", "Zane", "2027-01-11T10:00:00Z");
  assert.equal(done.status, "approved");
  assert.equal(waiting([done]).length, 0);
  assert.throws(() => resolveItem(done, "rejected", "Zane", "2027-01-11T10:01:00Z"));
  assert.throws(() => resolveItem(queue[0], "approved", " ", "2027-01-11T10:01:00Z"));
});
