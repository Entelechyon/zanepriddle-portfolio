import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { calSignatureOk, parseBooking } from "../lib/live/calcom.ts";
import { briefing, callDate, clientJson, host, jobSheetDraft, repoName } from "../lib/live/docs.ts";
import { readinessNotice } from "../lib/live/readiness-core.ts";
import { isoToMelbourne, melbourneToIso } from "../lib/live/time.ts";

const src = {
  id: "3f2a9c10-0000-4000-8000-000000000000", website: "https://www.harbourplumbing.com.au/contact", sell: "Plumbing for homes",
  task: "Chasing quotes  that go quiet", source: "Google", triageFit: "Good fit.", firstFix: "Quote follow-ups",
  questionnaire: { whyNow: "Busy season", tried: "", freedTime: "More jobs" }, callAt: "2027-01-11T22:30:00.000Z",
};

test("names: host and repo name are safe and stable", () => {
  assert.equal(host(src.website), "harbourplumbing.com.au");
  assert.equal(repoName(src), "client-harbourplumbing-3f2a");
  assert.equal(repoName({ id: src.id, website: "" }), "client-client-3f2a");
  assert.match(repoName({ id: src.id, website: "https://Ünïcode..co/x" }), /^client-[a-z0-9-]+-3f2a$/);
});

test("briefing: business facts only, no name or email", () => {
  const text = briefing(src);
  assert.match(text, /Chasing quotes that go quiet/);
  assert.match(text, /Already tried:\*\* Not supplied/);
  assert.doesNotMatch(text, /@/);
});

test("call date is the Melbourne date, not the UTC one", () => {
  assert.equal(callDate(src.callAt), "2027-01-12");
  assert.equal(JSON.parse(clientJson(src, "https://x/admin")).firstSession, "2027-01-12");
  const sheet = jobSheetDraft(src, "**Client:**\n**Date of first session:**\n## 1. The job\nOne sentence. What triggers it, and what \"done\" looks like.");
  assert.ok(sheet.startsWith("<!-- DRAFT"));
  assert.match(sheet, /\*\*Client:\*\* harbourplumbing\.com\.au/);
  assert.match(sheet, /2027-01-12/);
  assert.match(sheet, /DRAFT from the enquiry: Chasing quotes that go quiet/);
});

test("Melbourne time round trip, summer and winter, and a skipped hour", () => {
  assert.equal(melbourneToIso("2027-01-12T09:30"), "2027-01-11T22:30:00.000Z"); // AEDT +11
  assert.equal(melbourneToIso("2027-07-12T09:30"), "2027-07-11T23:30:00.000Z"); // AEST +10
  assert.equal(isoToMelbourne(new Date("2027-01-11T22:30:00Z")), "2027-01-12T09:30");
  assert.equal(melbourneToIso("2027-10-03T02:30"), null); // clocks jump 2am -> 3am
  assert.equal(melbourneToIso("nonsense"), null);
});

test("Cal.com: signature and booking parsing", () => {
  const secret = "c".repeat(32), body = '{"triggerEvent":"BOOKING_CREATED"}';
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(calSignatureOk(body, sig, secret), true);
  assert.equal(calSignatureOk(body + " ", sig, secret), false);
  assert.equal(calSignatureOk(body, null, secret), false);
  assert.equal(calSignatureOk(body, sig, "short"), false);
  const booking = parseBooking({ triggerEvent: "BOOKING_CREATED", payload: {
    uid: "abc", startTime: "2027-01-11T22:30:00Z", attendees: [{ email: "owner@example.test" }, { email: 5 }],
    metadata: { videoCallUrl: "https://meet.example/abc" }, location: "javascript:alert(1)" } });
  assert.deepEqual(booking, { trigger: "BOOKING_CREATED", uid: "abc", startTime: "2027-01-11T22:30:00Z", emails: ["owner@example.test"], meetingUrl: "https://meet.example/abc" });
  assert.equal(parseBooking({ triggerEvent: "BOOKING_CREATED", payload: { uid: "abc", startTime: "x" } }), null);
  assert.equal(parseBooking({ triggerEvent: "X", payload: { uid: "a", startTime: "2027-01-11T22:30:00Z", location: "javascript:x" } }).meetingUrl, null);
});

test("readiness notice: counts what isn't ready", () => {
  const bad = readinessNotice("harbour", "2027-01-11T22:30:00Z", [{ name: "Repo", ok: true, detail: "" }, { name: "Key", ok: false, detail: "401" }]);
  assert.match(bad.title, /1 not ready/);
  assert.equal(bad.priority, "high");
  assert.match(bad.message, /NOT READY {2}Key: 401/);
  assert.match(readinessNotice("h", null, [{ name: "Repo", ok: true, detail: "" }]).title, /all ready \(call time not set\)/);
});
