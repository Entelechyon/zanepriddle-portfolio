import { entryToken, authConfigured } from "./auth";
import { createOpportunity, getOpportunity, logEvent, moveTo, pipelineEnabled, updateOpportunity } from "./db";
import { runTriage, triageEnabled } from "./triage";

type Enquiry = { name: string; email: string; website: string; sell: string; task: string; source: string; updates: boolean };

/**
 * Saves a form entry to the pipeline. Returns its id and a signed review link for Zane's alert
 * email, or null when the pipeline isn't set up (the form still works by email alone).
 */
export async function recordEnquiry(enquiry: Enquiry, origin: string) {
  if (!pipelineEnabled()) return null;
  const row = await createOpportunity(enquiry);
  const reviewUrl = authConfigured() ? `${origin}/pipeline/${row.id}?t=${entryToken(row.id)}` : `${origin}/pipeline/${row.id}`;
  return { id: row.id, reviewUrl };
}

/** Drafts the triage, then hands the entry to Zane for review. Never throws. */
export async function triageEntry(id: string) {
  try {
    const entry = await getOpportunity(id);
    if (!entry) return;
    if (!triageEnabled()) {
      await moveTo(id, "awaiting_review");
      await logEvent(id, "triage", "Skipped: ANTHROPIC_API_KEY is not set");
      return;
    }
    try {
      const triage = await runTriage(entry);
      await moveTo(id, "awaiting_review", { triage, triage_error: null });
      await logEvent(id, "triage", `Drafted: ${triage.fit} fit`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await moveTo(id, "awaiting_review", { triage_error: message });
      await logEvent(id, "triage", `Failed: ${message}`);
    }
  } catch (err) {
    console.error("Triage step failed", err);
  }
}

export async function retriage(id: string) {
  await updateOpportunity(id, { triage_error: null });
  await triageEntry(id);
}
