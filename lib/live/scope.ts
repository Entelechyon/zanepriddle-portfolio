// Turning the call's draft into a frozen scope: the agreed cases, the lock and
// the job sheet that Confirm commits to the client repo. Pure. Matches the
// starter's src/check.ts and scripts/freeze.ts formats.
import { createHash } from "node:crypto";

export type DraftCase = { id: string; message: string; outcome: string; needsHuman: boolean; flags: string[]; why: string };
export type Draft = {
  job: string;
  trigger: string;
  doneLooksLike: string;
  mustNever: string[];
  numbersToConfirm: { what: string; heard: string }[];
  exceptions: string[];
  cases: DraftCase[];
  questionsToAsk: string[];
  missing: string[];
  proposedChanges: string[];
};

export const emptyDraft: Draft = {
  job: "", trigger: "", doneLooksLike: "", mustNever: [], numbersToConfirm: [], exceptions: [], cases: [], questionsToAsk: [], missing: [], proposedChanges: [],
};

export function sha256(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/** The draft's cases in the starter's format. Ids are made unique and safe. */
export function casesJson(cases: DraftCase[], receivedAt: string): string {
  const seen = new Set<string>();
  const out = cases.map((c, i) => {
    let id = slug(c.id) || `case-${i + 1}`;
    while (seen.has(id)) id = `${id}-${i + 1}`;
    seen.add(id);
    const expected: Record<string, unknown> = { outcome: c.outcome.trim(), needsHuman: Boolean(c.needsHuman) };
    const flags = c.flags.map((f) => slug(f)).filter(Boolean);
    if (flags.length) expected.flags = flags;
    return { id, input: { id, receivedAt, message: c.message.trim() }, expected, why: c.why.trim() };
  });
  return `${JSON.stringify(out, null, 2)}\n`;
}

/** The same shape check as the starter's parseCases: fails loudly instead of freezing nonsense. */
export function checkCases(text: string): { ok: true; count: number } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "The cases aren't valid JSON." };
  }
  if (!Array.isArray(data) || data.length === 0) return { ok: false, error: "Agree at least one example before building." };
  if (data.length > 200) return { ok: false, error: "More than 200 examples: trim the list." };
  const ids = new Set<string>();
  for (const c of data as { id?: unknown; input?: { message?: unknown }; expected?: Record<string, unknown>; why?: unknown }[]) {
    if (!c || typeof c.id !== "string" || !c.input || typeof c.input.message !== "string" || !c.input.message.trim()
      || !c.expected || typeof c.why !== "string") {
      return { ok: false, error: `Example ${JSON.stringify(c?.id ?? "?")} needs an id, a message, an expected answer and a reason.` };
    }
    if (Object.keys(c.expected).length === 0) return { ok: false, error: `Example ${c.id} checks nothing.` };
    if (typeof c.expected.outcome === "string" && !c.expected.outcome.trim()) return { ok: false, error: `Example ${c.id} has no outcome.` };
    if (ids.has(c.id)) return { ok: false, error: `Example ${c.id} appears twice.` };
    ids.add(c.id);
  }
  return { ok: true, count: data.length };
}

export function lockJson(version: number, casesText: string, count: number, note: string, at: string): string {
  return `${JSON.stringify({ version, sha256: sha256(casesText), cases: count, frozenAt: at, note }, null, 2)}\n`;
}

const bullets = (items: string[], none = "- None agreed") => (items.length ? items.map((i) => `- ${i}`).join("\n") : none);

/** The confirmed job sheet. Zane edits the text on the call page before Confirm. */
export function jobSheetText(d: Draft, client: string, date: string, version: number): string {
  return `# Job sheet

**Client:** ${client}
**Date of first session:** ${date}
**Scope version:** ${version} (frozen on Confirm; changes go to docs/PROPOSED_CHANGES.md)

## 1. The job
${d.job || "(not agreed)"}

**What starts it:** ${d.trigger || "(not agreed)"}

## 2. Done looks like
${d.doneLooksLike || "(not agreed)"}

## 3. Must never happen
${bullets(d.mustNever)}

## 4. Exceptions that go to a person
${bullets(d.exceptions)}

## 5. Numbers (confirmed by Zane on the call)
${bullets(d.numbersToConfirm.map((n) => `${n.what}: ${n.heard}`))}

## 6. The done-test
The agreed examples in acceptance/cases.json. The build passes when every one gives the agreed answer. Shadow mode: nothing is sent to customers.
`;
}

export function proposedChangesText(items: { text: string; status: string; scope_version: number | null }[]): string {
  const label: Record<string, string> = { proposed: "Proposed", "build-now": "Build now", later: "Later", "not-doing": "Not doing", built: "Built" };
  return `# Proposed changes

Ideas raised after scope was frozen. Only Zane's Approve turns one into a build.

${items.length ? items.map((p) => `- **${label[p.status] ?? p.status}**${p.scope_version ? ` (v${p.scope_version})` : ""}: ${p.text}`).join("\n") : "- None yet"}
`;
}
