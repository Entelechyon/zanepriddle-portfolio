// Enquiry classifier. Rules are tried in order; the first rule whose `match`
// hits and whose `unless` doesn't wins. Order the rules from most specific to
// least. Returns the words that matched so the decision can say why.

export type Rule = {
  outcome: string;
  label: string;
  match: RegExp[];
  unless?: RegExp[];
};

export type Classification = {
  outcome: string;
  label: string;
  /** The words that matched, or null when the fallback was used. */
  matched: string | null;
};

export function classify(text: string, rules: Rule[], fallback: { outcome: string; label: string }): Classification {
  for (const rule of rules) {
    if (rule.unless?.some((pattern) => pattern.test(text))) continue;
    for (const pattern of rule.match) {
      const hit = pattern.exec(text);
      if (hit) return { outcome: rule.outcome, label: rule.label, matched: hit[0] };
    }
  }
  return { ...fallback, matched: null };
}

/** Joins the matched words into a short "why" line. */
export function because(matched: string | null, otherwise = "No rule matched, so a person decides"): string {
  return matched ? `Says "${matched.trim()}"` : otherwise;
}
