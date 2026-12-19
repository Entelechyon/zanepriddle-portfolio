// Fictional example: a plumbing business whose quotes go quiet.
// The job: sort each message about a quote or enquiry, and plan follow-ups
// that stop the moment the customer decides or asks us to stop.

import { because, classify, findExceptions, has, nextFollowUp, type Rule } from "../../src/components/index.ts";
import type { Decision, Job, JobInput } from "../../src/types.ts";

// Fictional business settings. On a real call these come from the job sheet.
const followUps = { afterBusinessDays: [2, 5, 10] };
const holidays = ["2027-01-01", "2027-01-26"]; // confirm the client's state holidays

const urgent: Rule[] = [
  {
    outcome: "urgent",
    label: "Urgent job",
    match: [/\b(burst|flood(ed|ing)?|gas leak|no hot water|sewage|overflowing|water everywhere)\b/i],
  },
];

const rules: Rule[] = [
  {
    outcome: "quote-question",
    label: "Question about a quote we sent",
    match: [/\b(the|your|my) (quote|estimate)( you sent)?\b/i],
    unless: [/\bhow much\b/i],
  },
  {
    outcome: "booking",
    label: "Wants to book a job",
    match: [/\b(book|booking|come out|available|availability)\b/i],
  },
  {
    outcome: "quote-request",
    label: "Asking for a price",
    match: [/\b(how much|quote|price|cost|estimate)\b/i],
  },
];

function decide(input: JobInput): Decision {
  const text = input.message.trim();
  const found = findExceptions(text);
  const flags = found.map((e) => e.flag);

  const decided = has(found, "already-decided");
  if (decided) {
    const lost = /\b(went with|found|chose|picked|going with)\b/i.test(decided.matched);
    return lost
      ? { outcome: "lost", summary: "Customer chose someone else", nextAction: "Stop follow-ups and close the quote as lost", reason: because(decided.matched), needsHuman: false, flags }
      : { outcome: "won", summary: "Customer accepted the quote", nextAction: "Stop follow-ups. Pass to the office to book the job in", reason: because(decided.matched), needsHuman: true, flags };
  }
  const stop = has(found, "stop-contact");
  if (stop) {
    return { outcome: "stop", summary: "Customer asked us to stop", nextAction: "Stop all follow-ups and mark them do-not-contact", reason: because(stop.matched), needsHuman: false, flags };
  }
  const unhappy = has(found, "complaint") ?? has(found, "legal");
  if (unhappy) {
    return { outcome: "complaint", summary: unhappy.label, nextAction: "Pass to the owner today. No automatic reply", reason: because(unhappy.matched), needsHuman: true, flags };
  }

  const isUrgent = classify(text, urgent, { outcome: "", label: "" });
  if (isUrgent.matched) {
    return { outcome: "urgent", summary: "Urgent job", nextAction: "Call them back within 30 minutes", reason: because(isUrgent.matched), needsHuman: true, flags };
  }

  // No message: this is the daily check on a quote that went out.
  const sentOn = input.context?.quoteSentOn;
  if (!text && typeof sentOn === "string") {
    const sent = Number(input.context?.followUpsSent ?? 0);
    const next = nextFollowUp({ sentOn, followUpsSent: sent, holidays }, followUps);
    if (!next) {
      return { outcome: "quote-gone-quiet", summary: `Quote sent ${sentOn}, ${sent} follow-ups, no reply`, nextAction: "No more automatic follow-ups. Owner decides whether to call", reason: `All ${followUps.afterBusinessDays.length} follow-ups sent`, needsHuman: true, flags };
    }
    return { outcome: "follow-up-scheduled", summary: `Quote sent ${sentOn}, no reply yet`, nextAction: `Send follow-up ${next.number} on ${next.on}`, reason: `Follow-up ${next.number} is ${followUps.afterBusinessDays[sent]} business days after the quote`, needsHuman: false, followUpOn: next.on, flags };
  }

  const kind = classify(text, rules, { outcome: "other", label: "Not sure what they need" });
  const next: Record<string, { action: string; human: boolean }> = {
    "quote-question": { action: "Pass to whoever wrote the quote and pause follow-ups", human: true },
    booking: { action: "Send the booking link", human: false },
    "quote-request": { action: "Send the quote request form and offer a site visit", human: false },
    other: { action: "Pass to the office to answer", human: true },
  };
  const step = next[kind.outcome] ?? next.other;
  return { outcome: kind.outcome, summary: kind.label, nextAction: step.action, reason: because(kind.matched), needsHuman: step.human, flags };
}

export const job: Job = {
  business: "Harbour Plumbing (fictional)",
  name: "Sort quote replies and enquiries, and follow up quotes until the customer decides",
  decide,
};
