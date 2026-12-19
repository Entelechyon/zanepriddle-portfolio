import assert from "node:assert/strict";
import test from "node:test";
import { buildToday, localDate } from "../lib/pipeline/today.ts";

const tz = "Australia/Melbourne";
const now = new Date("2026-12-19T00:00:00Z"); // 11am Saturday 19 Dec in Melbourne
const row = (id, over = {}) => ({ id, status: "Accepted", next_action: "Do the thing", due_date: null,
  created_at: new Date("2026-12-18T00:00:00Z"), contact_stopped_at: null, call_at: null, ...over });

test("local date follows Melbourne, not UTC", () => {
  assert.equal(localDate(new Date("2026-12-18T14:00:00Z"), tz), "2026-12-19");
});

test("sorts each entry into one bucket, most urgent first", () => {
  const t = buildToday([
    row("review", { status: "Teardown queued", due_date: "2026-12-24" }),
    row("later-review", { status: "Teardown queued", due_date: "2027-01-08" }),
    row("new", { status: "New", due_date: "2026-12-22" }),
    row("late", { due_date: "2026-12-17" }),
    row("call", { status: "Call booked", call_at: new Date("2026-12-19T03:00:00Z") }),
    row("stopped", { status: "New", contact_stopped_at: new Date() }),
    row("closed", { status: "Closed", due_date: "2026-12-01" }),
  ], now, tz);
  assert.deepEqual(t.items.map((i) => i.id), ["call", "late", "new", "review"]);
  assert.deepEqual(t.counts, { call: 1, overdue: 1, new: 1, review: 1 });
  assert.equal(t.date, "2026-12-19");
  assert.equal(t.nextCall, "2026-12-19T03:00:00.000Z");
});

test("carries no client details", () => {
  const t = buildToday([row("x", { status: "New", request: { name: "Secret Co", email: "a@b.test" } })], now, tz);
  assert.ok(!JSON.stringify(t).includes("Secret"));
  assert.ok(!JSON.stringify(t).includes("@"));
});
