// Prices quoted in emails and templates. The homepage has its own copy in app/page.tsx.
export const firstWeekPrice = "A$1,200"; // founding price for the first five clients, then A$2,000
// Confirmed by Zane on 19 Dec 2026: one workflow, monitoring, monthly check, one improvement (up to an hour), one-business-day replies.
export const retainerPrice = "A$390";
export const defectDays = 14; // defects in the agreed work fixed free for 14 days after Friday

/** The specific first week a review recommends. All three or none. */
export type ReviewOffer = { finding: string; friday: string; proof: string };

export function parseOffer(form: FormData): ReviewOffer | null | "invalid" {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v.length <= 600 && !v.includes("\0") ? v.trim() : null;
  };
  const finding = get("finding"), friday = get("friday"), proof = get("proof");
  if (finding === null || friday === null || proof === null) {
    // Fields absent entirely means no offer; present but malformed is invalid.
    return [form.get("finding"), form.get("friday"), form.get("proof")].every((v) => v === null) ? null : "invalid";
  }
  const filled = [finding, friday, proof].filter(Boolean).length;
  if (filled === 0) return null;
  if (filled < 3) return "invalid";
  // Let Zane type "By Friday you'd have ..." or just the ending; the email supplies the lead-in.
  const strip = (s: string, lead: RegExp) => s.replace(lead, "").replace(/\.$/, "");
  return {
    finding,
    friday: strip(friday, /^by friday,?\s*(you'?d have\s*)?/i),
    proof: strip(proof, /^on (our|the) first call,?\s*(we'?ll\s*)?/i),
  };
}
