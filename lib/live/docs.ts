// The documents written into a new client workspace before the call. Pure.
// Business facts only: the enquirer's name and email never go into the repo,
// because the build agent reads it.

export type WorkspaceSource = {
  id: string;
  website: string;
  sell: string;
  task: string;
  source: string;
  triageFit: string | null;
  firstFix: string | null;
  /** From the review: three other improvements, and what one week could build. */
  improvements?: string[] | null;
  oneWeek?: string | null;
  questionnaire: { whyNow: string; tried: string; freedTime: string } | null;
  callAt: string | null;
};

export function host(website: string): string {
  const raw = website.trim().replace(/^https?:\/\//i, "").split(/[/?#]/)[0] ?? "";
  return raw.replace(/^www\./i, "").toLowerCase();
}

/** client-<site>-<4 chars of the entry id>, safe as a GitHub and Vercel name. */
export function repoName(source: Pick<WorkspaceSource, "id" | "website">): string {
  const slug = host(source.website).replace(/\.(com|net|org|co|io)(\.au)?$|\.au$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "client";
  return `client-${slug}-${source.id.replace(/-/g, "").slice(0, 4)}`;
}

/** The call's date in Melbourne (a 9am call is the previous day in UTC). */
export function callDate(callAt: string | null): string | null {
  return callAt ? new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" }).format(new Date(callAt)) : null;
}

const line = (value: string | null | undefined, fallback = "Not supplied") => (value && value.trim() ? value.trim().replace(/\s+/g, " ") : fallback);

export function briefing(s: WorkspaceSource): string {
  return `# Research briefing

Filled in before the call from the enquiry, the questionnaire and the research. Business facts only: no names, emails or customer details.

**Website:** ${line(s.website)}
**What they sell:** ${line(s.sell)}
**Where enquiries come from:** ${line(s.source)}

## The job they asked about
${line(s.task)}

## What we found
${line(s.triageFit, "No research yet.")}

## Likely first fix
${line(s.firstFix, "Not suggested yet. Confirm on the call.")}

## Other improvements from the review
${s.improvements?.length ? s.improvements.map((i) => `- ${line(i)}`).join("\n") : "None recorded."}

## What one week could build
${s.oneWeek ? `By Friday: ${line(s.oneWeek)}` : "Not suggested yet. Agree it on the call."}

## From the questionnaire
- **Why now:** ${line(s.questionnaire?.whyNow)}
- **Already tried:** ${line(s.questionnaire?.tried)}
- **What they'd do with the time:** ${line(s.questionnaire?.freedTime)}

## Questions to confirm on the call
- How many times a week does this happen, and how long does each take?
- Who does it today, and what do they check by hand?
- Which past examples can we use, with customer details removed?
- What must never happen?
`;
}

export function jobSheetDraft(s: WorkspaceSource, starterSheet: string): string {
  const date = callDate(s.callAt) ?? "(date)";
  const filled = starterSheet
    .replace("**Client:**", `**Client:** ${host(s.website) || "(business)"}`)
    .replace("**Date of first session:**", `**Date of first session:** ${date}`)
    .replace("## 1. The job\nOne sentence. What triggers it, and what \"done\" looks like.", `## 1. The job\nOne sentence. What triggers it, and what "done" looks like.\n\nDRAFT from the enquiry: ${line(s.task)}${s.firstFix ? `\nSuggested first fix: ${line(s.firstFix)}` : ""}`);
  return `<!-- DRAFT: filled before the call. Confirmed and frozen on the call. -->\n${filled}`;
}

export function clientJson(s: WorkspaceSource, pipelineUrl: string): string {
  return `${JSON.stringify({
    client: host(s.website) || "(business)",
    job: line(s.task, "(the job)"),
    firstSession: callDate(s.callAt),
    pipelineEntry: `${pipelineUrl}#${s.id}`,
  }, null, 2)}\n`;
}
