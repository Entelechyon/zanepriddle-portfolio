import assert from "node:assert/strict";
import test from "node:test";
import { handle, mode } from "../src/switch.ts";

const input = { id: "t1", from: "customer@example.test", message: "How much for a kayak?" };

test("unknown or missing JOB_MODE falls back to shadow", () => {
  assert.equal(mode(undefined), "shadow");
  assert.equal(mode("LIVE"), "shadow");
  assert.equal(mode("live"), "live");
  assert.equal(mode("off"), "off");
});

test("off does nothing", async () => {
  let calls = 0;
  assert.deepEqual(await handle(input, "off", async () => { calls++; }), { mode: "off" });
  assert.equal(calls, 0);
});

test("shadow decides but never acts", async () => {
  let calls = 0;
  const out = await handle(input, "shadow", async () => { calls++; });
  assert.equal(calls, 0);
  assert.equal(out.mode === "shadow" && out.acted, false);
});

test("live acts once", async () => {
  let calls = 0;
  const out = await handle(input, "live", async () => { calls++; });
  assert.equal(calls, 1);
  assert.equal(out.mode === "live" && out.acted, true);
});
