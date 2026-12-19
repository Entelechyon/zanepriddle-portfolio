"use server";

import { live } from "@/lib/live/config";
import { addProposal, addTranscript, ensureCall, botAction, confirmDefaults, confirmScope, decideProposal, refreshDraft, ScopeError } from "@/lib/live/call";
import { uuid } from "@/lib/pipeline/input";
import { isAdmin } from "@/lib/pipeline/security";
import { setRetention } from "@/lib/live/recordings";
import { approveItem, draftWrapup, reopenItem, WrapupError } from "@/lib/live/wrapup";

type Result = { ok: boolean; message: string };

async function guard(id: unknown): Promise<string> {
  if (!live.enabled() || typeof id !== "string" || !uuid.test(id) || !await isAdmin()) throw new Error("Not allowed");
  return id;
}

const fail = (error: unknown, fallback: string): Result => ({
  ok: false, message: error instanceof ScopeError || error instanceof WrapupError || error instanceof Error ? `${fallback} ${error.message}` : fallback,
});

export async function notetaker(id: string, op: "send" | "consent" | "pause" | "resume" | "end"): Promise<Result> {
  const entry = await guard(id);
  if (!["send", "consent", "pause", "resume", "end"].includes(op)) return { ok: false, message: "Unknown action." };
  try {
    await botAction(entry, op);
    const said = { send: "Notetaker is joining. It isn't recording yet.", consent: "Recording started.", pause: "Recording paused.", resume: "Recording resumed.", end: "Notetaker left the call." };
    return { ok: true, message: said[op] };
  } catch (error) {
    return fail(error, "The notetaker didn't respond. Keep going and paste notes instead.");
  }
}

export async function pasteNotes(id: string, text: string): Promise<Result> {
  const entry = await guard(id);
  if (typeof text !== "string" || !text.trim()) return { ok: false, message: "Nothing to add." };
  await addTranscript(entry, "paste", "Notes", text);
  return { ok: true, message: "Added. The draft updates shortly." };
}

export async function refreshNow(id: string): Promise<Result> {
  const entry = await guard(id);
  const ran = await refreshDraft(entry, true);
  return { ok: ran, message: ran ? "Draft updated." : "No new transcript since the last draft, or one is already updating." };
}

export async function loadConfirm(id: string) {
  return confirmDefaults(await guard(id));
}

export async function confirmAndBuild(id: string, expectVersion: number, jobSheet: string, cases: string, note: string): Promise<Result> {
  const entry = await guard(id);
  if (!Number.isInteger(expectVersion) || typeof jobSheet !== "string" || typeof cases !== "string" || jobSheet.length > 50_000 || cases.length > 500_000) {
    return { ok: false, message: "Invalid scope." };
  }
  try {
    const { version } = await confirmScope(entry, expectVersion, jobSheet, cases, typeof note === "string" ? note.slice(0, 500) : "");
    return { ok: true, message: `Scope v${version} frozen and the build has started. Your phone gets the result.` };
  } catch (error) {
    return fail(error, "Not confirmed.");
  }
}

export async function proposal(id: string, op: "add" | "build-now" | "later" | "not-doing" | "proposed", value: string): Promise<Result> {
  const entry = await guard(id);
  if (op === "add") {
    await addProposal(entry, String(value));
    return { ok: true, message: "Logged as a proposed change." };
  }
  if (!["build-now", "later", "not-doing", "proposed"].includes(op) || !uuid.test(value)) return { ok: false, message: "Invalid." };
  await decideProposal(entry, value, op);
  return { ok: true, message: op === "build-now" ? "Added to the next build. Confirm the next scope version to build it." : "Saved." };
}

export async function retention(id: string, op: "keep-12-months" | "default" | "marketing-ok" | "marketing-no", note: string): Promise<Result> {
  const entry = await guard(id);
  if (!["keep-12-months", "default", "marketing-ok", "marketing-no"].includes(op)) return { ok: false, message: "Invalid." };
  await ensureCall(entry);
  await setRetention(entry, op, typeof note === "string" ? note.trim().slice(0, 300) : "");
  const said = { "keep-12-months": "Recording kept for 12 months from the call.", default: "Back to deleting after 30 days.", "marketing-ok": "Marketing permission recorded.", "marketing-no": "Marketing permission removed." };
  return { ok: true, message: said[op] };
}

const itemKeys = ["job-sheet", "summary", "agreed-email", "test-1", "payment-email", "access", "tonight", "check-in", "pipeline"];

/** The after-call list: draft it (again), approve an item with edits, or reopen one to edit. Sends nothing. */
export async function afterCall(id: string, op: "draft" | "approve" | "reopen", key = "", edits: { text?: string; subject?: string; body?: string; answer?: string } = {}): Promise<Result> {
  const entry = await guard(id);
  try {
    if (op === "draft") {
      const ran = await draftWrapup(entry, true);
      return { ok: ran, message: ran ? "After-call list drafted. Nothing is sent until you approve it." : "Couldn't draft the list. Try again, or use the PR 9 templates by hand." };
    }
    if (!itemKeys.includes(key) || typeof edits !== "object" || edits === null) return { ok: false, message: "Invalid." };
    if (op === "approve") return { ok: true, message: await approveItem(entry, key, edits) };
    if (op === "reopen") {
      await reopenItem(entry, key);
      return { ok: true, message: "Reopened for editing." };
    }
    return { ok: false, message: "Unknown action." };
  } catch (error) {
    return fail(error, "Not saved.");
  }
}
