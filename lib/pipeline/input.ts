export const FIELDS = {
  name: "Name",
  email: "Email",
  website: "Website",
  sell: "What they sell, and to whom",
  task: "Job costing them the most time or money",
  source: "Where new customers come from",
} as const;
type Field = keyof typeof FIELDS;
// Website is optional: plenty of good businesses have a poor site or none.
const OPTIONAL = new Set<Field>(["website"]);
export type TeardownRequest = Record<Field, string> & { updates: boolean };
export type Questionnaire = { whyNow: string; tried: string; freedTime: string; recording: string };
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRequest(body: unknown): TeardownRequest | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const out = {} as TeardownRequest;
  for (const key of Object.keys(FIELDS) as Field[]) {
    const value = input[key] ?? "";
    if (typeof value !== "string" || value.length > 2000 || value.includes("\0")) return null;
    if (!value.trim() && !OPTIONAL.has(key)) return null;
    out[key] = value.trim();
  }
  // Do not let a caller supply multiple SMTP recipients or display-name syntax.
  if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\.[A-Z]{2,63}$/i.test(out.email) ||
      out.email.length > 254 || /[\r\n]/.test(out.name + out.website)) return null;
  out.updates = input.updates === "yes";
  return out;
}

export function httpsUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

export function parseQuestionnaire(form: FormData): Questionnaire | null {
  const clean = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" && v.length <= 2000 && !v.includes("\0") ? v.trim() : null;
  };
  const whyNow = clean("whyNow"), tried = clean("tried"), freedTime = clean("freedTime"), recording = clean("recording");
  if (whyNow === null || tried === null || freedTime === null || recording === null) return null;
  const link = recording ? httpsUrl(recording) : "";
  if (link === null) return null;
  return { whyNow, tried, freedTime, recording: link };
}
