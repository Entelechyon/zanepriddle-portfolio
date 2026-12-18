// The pipeline's stages. Every open opportunity carries a next action and a due date;
// these are the defaults a stage starts with, and Zane can change both on any entry.

export const STAGES = [
  { key: "new", label: "New enquiry", next: "Triage is running", days: 0 },
  { key: "awaiting_review", label: "Awaiting review", next: "Read the summary, then accept or decline", days: 2 },
  { key: "accepted", label: "Accepted, missing info", next: "Wait for their answers, then queue the teardown", days: 3 },
  { key: "teardown_queued", label: "Teardown queued", next: "Record and send the teardown video", days: 5 },
  { key: "delivered", label: "Teardown delivered", next: "Follow up if no call is booked", days: 3 },
  { key: "session_booked", label: "First call booked", next: "Run the call: show a rough working version", days: 2 },
  { key: "prototype_shown", label: "Prototype shown", next: "Send the first-week payment link", days: 1 },
  { key: "paid", label: "Paid, first week running", next: "Finish the build: all changes within two days", days: 2 },
  { key: "week_done", label: "First week done", next: "Offer the retainer, or hand over cleanly", days: 3 },
  { key: "continuing", label: "Continuing", next: "Next check-in", days: 5 },
  { key: "closed", label: "Closed", next: "", days: 0 },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];

export const CLOSE_REASONS = [
  "Not a fit",
  "No reply",
  "Didn't book a call",
  "Didn't go ahead after the call",
  "Handed over",
  "Other",
] as const;

export function stage(key: string) {
  return STAGES.find((s) => s.key === key) ?? STAGES[0];
}

export function isStage(key: string): key is StageKey {
  return STAGES.some((s) => s.key === key);
}
