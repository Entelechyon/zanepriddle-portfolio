import assert from "node:assert/strict";
import test from "node:test";
import { handle, mode } from "../src/switch.ts";

const routine = { id: "t1", receivedAt: "2027-01-11", message: "How much to replace a hot water system?" };
const needsPerson = { id: "t2", receivedAt: "2027-01-11", message: "Pipe burst, water everywhere" };

test("unknown or missing JOB_MODE falls back to shadow", () => {
  assert.equal(mode(undefined), "shadow");
  assert.equal(mode("LIVE"), "shadow");
  assert.equal(mode("live"), "live");
  assert.equal(mode("off"), "off");
});

test("off does nothing", async () => {
  let calls = 0;
  assert.deepEqual(await handle(routine, "off", async () => { calls++; }), { mode: "off" });
  assert.equal(calls, 0);
});

test("shadow decides but never acts", async () => {
  let calls = 0;
  const out = await handle(routine, "shadow", async () => { calls++; });
  assert.equal(calls, 0);
  assert.equal(out.mode === "shadow" && out.acted, false);
});

test("live acts once on a routine decision", async () => {
  let calls = 0;
  const out = await handle(routine, "live", async () => { calls++; });
  assert.equal(calls, 1);
  assert.equal(out.mode === "live" && out.acted, true);
});

test("live never acts on a decision that needs a person", async () => {
  let calls = 0;
  const out = await handle(needsPerson, "live", async () => { calls++; });
  assert.equal(calls, 0);
  assert.equal(out.mode === "live" && out.acted, false);
});
