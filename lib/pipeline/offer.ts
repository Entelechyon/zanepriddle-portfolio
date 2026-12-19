// Prices quoted in emails and templates. The homepage has its own copy in app/page.tsx.
export const firstWeekPrice = "A$1,200"; // founding price for the first five clients, then A$2,000
// Confirmed by Zane on 19 Dec 2026: one workflow, monitoring, monthly check, one improvement (up to an hour), one-business-day replies.
export const retainerPrice = "A$390";
export const defectDays = 14; // defects in the agreed work fixed free for 14 days after Friday

/**
 * What the free review recommends, written into the review email.
 * The video covers the same points, plus one question at the end.
 *  - fix: the one fix I'd make first, and why (required)
 *  - improvements: up to three other improvements I'd recommend
 *  - week: what we could build together in one week, or null when no paid build is needed
 */
export type ReviewSummary = {
  fix: string;
  improvements: string[];
  week: { friday: string; proof: string } | null;
};

const clean = (form: FormData, key: string) => {
  const v = form.get(key);
  if (v === null) return "";
  return typeof v === "string" && v.length <= 600 && !v.includes("\0") ? v.trim().replace(/\.$/, "") : null;
};

export function parseReview(form: FormData): ReviewSummary | "invalid" {
  const fix = clean(form, "fix");
  const improvements = ["improvement1", "improvement2", "improvement3"].map((k) => clean(form, k));
  const friday = clean(form, "friday"), proof = clean(form, "proof");
  if (fix === null || friday === null || proof === null || improvements.includes(null)) return "invalid";
  if (!fix) return "invalid";
  if (Boolean(friday) !== Boolean(proof)) return "invalid";
  // Let Zane type "By Friday you'd have ..." or just the ending; the email supplies the lead-in.
  const strip = (s: string, lead: RegExp) => s.replace(lead, "");
  return {
    fix,
    improvements: (improvements as string[]).filter(Boolean),
    week: friday ? {
      friday: strip(friday, /^by friday,?\s*(you'?d have\s*)?/i),
      proof: strip(proof, /^on (our|the) first call,?\s*(we'?ll\s*)?/i),
    } : null,
  };
}
