// Fictional example: a kayak hire business's enquiries.
// The job: answer price and booking questions straight away, send big groups
// and weather questions to the owner, and pass everything else to a person.

import { because, classify, findExceptions, has, type Rule } from "../../src/components/index.ts";
import type { Decision, Job, JobInput } from "../../src/types.ts";

const largeGroup = 10;

const rules: Rule[] = [
  {
    outcome: "weather",
    label: "Worried about the weather",
    match: [/\b(weather|wind(y)?|storm|rain(ing)?|forecast)\b/i],
  },
  {
    outcome: "cancellation",
    label: "Wants to cancel",
    match: [/\b(cancel\w*|refund my booking)\b/i],
  },
  {
    outcome: "lost-property",
    label: "Lost property",
    match: [/\b(left|lost|forgot)\b[^.?!]{0,30}\b(in|at|on)\b/i],
  },
  {
    outcome: "quote",
    label: "Asking for a price",
    match: [/\b(how much|quote|price|cost|rates?)\b/i],
  },
  {
    outcome: "booking",
    label: "Wants to book",
    match: [/\b(book|booking|available|availability|reserve)\b/i],
  },
];

const steps: Record<string, { action: string; human: boolean }> = {
  weather: { action: "Pass to the owner to check the forecast and reply", human: true },
  cancellation: { action: "Send the cancellation policy and the cancel link", human: false },
  "lost-property": { action: "Pass to staff to check the van and the shed", human: true },
  quote: { action: "Send the price list", human: false },
  booking: { action: "Send the booking link", human: false },
  other: { action: "Pass to staff to answer", human: true },
};

function groupSize(text: string): number | null {
  const hit = /\b(?:group|party|team) of (\d{1,3})\b|\b(\d{1,3}) (?:people|of us|adults|kids|paddlers)\b/i.exec(text);
  return hit ? Number(hit[1] ?? hit[2]) : null;
}

function decide(input: JobInput): Decision {
  const text = input.message.trim();
  const found = findExceptions(text);
  const flags = found.map((e) => e.flag);
  const unhappy = has(found, "complaint") ?? has(found, "legal");
  if (unhappy) {
    return { outcome: "complaint", summary: unhappy.label, nextAction: "Pass to the owner today. No automatic reply", reason: because(unhappy.matched), needsHuman: true, flags };
  }

  const kind = classify(text, rules, { outcome: "other", label: "Not sure what they need" });
  const size = groupSize(text);
  if ((kind.outcome === "booking" || kind.outcome === "quote") && size !== null && size >= largeGroup) {
    return { outcome: "large-group", summary: `Group of ${size}`, nextAction: "Pass to the owner to quote and check boats", reason: `${size} people is ${largeGroup} or more`, needsHuman: true, flags: [...flags, "large-group"] };
  }
  const step = steps[kind.outcome] ?? steps.other;
  return { outcome: kind.outcome, summary: kind.label, nextAction: step.action, reason: because(kind.matched), needsHuman: step.human, flags };
}

export const job: Job = {
  business: "Riverbend Kayak Hire (fictional)",
  name: "Answer price and booking enquiries, and pass the rest to the right person",
  decide,
};
