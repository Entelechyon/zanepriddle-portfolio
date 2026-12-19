// Takes personal details out of text before it goes to the model. Pure.
// It can't promise to catch every name, so the rule stays: send the model as
// little as the job needs, and run this over all of it.

const email = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// 8 or more digits, with the spaces, dots, dashes and brackets phone numbers
// use (04xx xxx xxx, (03) 9xxx xxxx, +61 4xx ...). Prices and counts are shorter.
const phone = /(?:\+?\d[\d\s().-]{6,}\d)/g;
const street = /\b\d{1,5}[A-Za-z]?(?:\/\d{1,5})?\s+(?:[A-Z][a-z]+\s){1,3}(?:St|Street|Rd|Road|Ave|Avenue|Dr|Drive|Ct|Court|Pl|Place|Ln|Lane|Cres|Crescent|Pde|Parade|Hwy|Highway|Way|Blvd|Boulevard|Tce|Terrace|Cl|Close|Gr|Grove)\b\.?/g;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words to treat as names: each part of the enquirer's name and of every speaker label. */
export function nameWords(names: (string | null | undefined)[]): string[] {
  const generic = new Set(["speaker", "notes", "owner", "client", "host", "guest", "unknown", "zane", "priddle"]);
  const words = names.flatMap((n) => (n ?? "").split(/[\s,()]+/)).map((w) => w.trim()).filter((w) => w.length >= 2 && /^[\p{L}'-]+$/u.test(w));
  return [...new Set(words.filter((w) => !generic.has(w.toLowerCase())))];
}

export function redact(text: string, names: string[] = []): string {
  let out = text.replace(email, "[email]").replace(street, "[address]");
  out = out.replace(phone, (m) => ((m.match(/\d/g)?.length ?? 0) >= 8 ? "[phone]" : m));
  for (const name of names) out = out.replace(new RegExp(`(?<![\\p{L}])${escape(name)}(?![\\p{L}])`, "gu"), "[name]");
  return out;
}

/** Speaker labels become Speaker 1, Speaker 2...; Zane's typed notes stay "Notes". */
export function speakerLabels(lines: { speaker: string | null }[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const l of lines) {
    const s = l.speaker ?? "Speaker";
    if (!map.has(s)) map.set(s, s === "Notes" ? "Notes" : `Speaker ${[...map.values()].filter((v) => v !== "Notes").length + 1}`);
  }
  return map;
}
