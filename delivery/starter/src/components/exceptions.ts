// Exception handling. These are the messages that must not get the normal
// treatment: the customer already decided, asked us to stop, is unhappy, or
// mentions a lawyer. Check them before classifying, and send them to a person
// or stop the automation.
//
// The patterns are deliberately broad. A false alarm costs a person a minute;
// a missed one sends a follow-up to someone who asked us to stop.

export type ExceptionRule = {
  flag: string;
  label: string;
  match: RegExp[];
};

export type Exception = { flag: string; label: string; matched: string };

export const commonExceptions: ExceptionRule[] = [
  {
    flag: "stop-contact",
    label: "Asked us to stop contacting them",
    match: [
      /\b(stop|quit|no need to keep|don'?t|do not|no more|please don'?t)\b[^.?!]{0,40}\b(follow(ing)?[- ]?(up|ups)|contact(ing)?|chas(e|ing)|email(ing)?|call(ing)?|messag(e|es|ing)|texts?|texting)\b/i,
      /\bunsubscribe\b/i,
      /\btake me off\b/i,
      /\bremove me\b/i,
    ],
  },
  {
    flag: "already-decided",
    label: "Already made a decision",
    match: [
      /\balready (accepted|booked|paid|signed|chosen|hired|gone ahead|went ahead|confirmed|approved)\b/i,
      /\b(we|i)('ve| have)? (accepted|approved|signed) (your|the) (quote|estimate|proposal)\b/i,
      /\bwent with (someone|another|a different)\b/i,
      /\b(found|chose|picked|going with) (someone|another|a different) (else|company|business|provider|plumber|clinic)?\b/i,
    ],
  },
  {
    flag: "complaint",
    label: "Unhappy or complaining",
    match: [/\b(complain(t|ing)?|unhappy|disappointed|unacceptable|terrible|worst|refund|rip[- ]?off)\b/i],
  },
  {
    flag: "legal",
    label: "Mentions legal action",
    match: [/\b(lawyer|solicitor|legal action|tribunal|ombudsman|fair trading|accc|small claims)\b/i],
  },
];

export function findExceptions(text: string, rules: ExceptionRule[] = commonExceptions): Exception[] {
  const found: Exception[] = [];
  for (const rule of rules) {
    for (const pattern of rule.match) {
      const hit = pattern.exec(text);
      if (hit) {
        found.push({ flag: rule.flag, label: rule.label, matched: hit[0] });
        break;
      }
    }
  }
  return found;
}

export function has(exceptions: Exception[], flag: string): Exception | undefined {
  return exceptions.find((e) => e.flag === flag);
}
