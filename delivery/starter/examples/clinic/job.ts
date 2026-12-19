// Fictional example: a physio clinic's front-desk inbox.
// The job: answer the routine messages (book, reschedule, fees) straight away,
// and make sure anything clinical or urgent reaches a person, never an
// automatic reply. Examples only: no real patient details, ever.

import { because, classify, findExceptions, has, type Rule } from "../../src/components/index.ts";
import type { Decision, Job, JobInput } from "../../src/types.ts";

const emergency: Rule[] = [
  {
    outcome: "emergency",
    label: "Possible emergency",
    match: [/\b(chest pain|can'?t breathe|cannot breathe|short of breath|numb(ness)? (in|down)|fainted|passed out|unconscious|stroke|suicid\w*)\b/i],
  },
];

const rules: Rule[] = [
  {
    outcome: "reschedule",
    label: "Wants to cancel or move an appointment",
    match: [/\b(cancel|reschedul\w*|move my (appointment|booking)|can'?t make (it|my))\b/i],
  },
  {
    outcome: "booking",
    label: "Wants an appointment",
    match: [/\b(book|booking|appointment|available|availability|get in)\b/i],
  },
  {
    outcome: "fees",
    label: "Asking about fees or rebates",
    match: [/\b(how much|cost|price|fees?|rebate|medicare|private health|health fund|gap)\b/i],
  },
  {
    outcome: "clinical-question",
    label: "Clinical question",
    match: [/\b(pain|painful|injur\w*|hurts?|sore|swell\w*|swollen|exercise|treatment|is it normal|should i)\b/i],
  },
];

const steps: Record<string, { action: string; human: boolean }> = {
  reschedule: { action: "Send the reschedule link", human: false },
  booking: { action: "Send the online booking link", human: false },
  fees: { action: "Send the fee schedule and rebate information", human: false },
  "clinical-question": { action: "Pass to a physio to reply. No automatic advice", human: true },
  other: { action: "Pass to reception", human: true },
};

function decide(input: JobInput): Decision {
  const text = input.message.trim();

  const urgent = classify(text, emergency, { outcome: "", label: "" });
  if (urgent.matched) {
    return { outcome: "emergency", summary: "Possible emergency", nextAction: "Reply with the emergency message (call 000) and alert reception now", reason: because(urgent.matched), needsHuman: true, flags: ["emergency"] };
  }

  const found = findExceptions(text);
  const flags = found.map((e) => e.flag);
  const unhappy = has(found, "complaint") ?? has(found, "legal");
  if (unhappy) {
    return { outcome: "complaint", summary: unhappy.label, nextAction: "Pass to the practice manager today. No automatic reply", reason: because(unhappy.matched), needsHuman: true, flags };
  }
  const stop = has(found, "stop-contact");
  if (stop) {
    return { outcome: "stop", summary: "Asked us to stop", nextAction: "Turn off reminders and marketing for this person", reason: because(stop.matched), needsHuman: false, flags };
  }

  const kind = classify(text, rules, { outcome: "other", label: "Not sure what they need" });
  const step = steps[kind.outcome] ?? steps.other;
  // A routine request that also mentions symptoms still gets the routine
  // reply, but a physio sees it too.
  const clinicalToo = kind.outcome !== "clinical-question" && classify(text, rules.slice(3), { outcome: "", label: "" }).matched;
  return {
    outcome: kind.outcome,
    summary: kind.label,
    nextAction: clinicalToo ? `${step.action}, and show a physio the symptoms mentioned` : step.action,
    reason: because(kind.matched),
    needsHuman: step.human || Boolean(clinicalToo),
    flags: clinicalToo ? [...flags, "mentions-symptoms"] : flags,
  };
}

export const job: Job = {
  business: "Bayside Physio (fictional)",
  name: "Answer routine front-desk messages, and send anything clinical or urgent to a person",
  decide,
};
