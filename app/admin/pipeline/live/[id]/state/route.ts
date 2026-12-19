import { after } from "next/server";
import { live } from "@/lib/live/config";
import { callState, refreshDraft } from "@/lib/live/call";
import { draftWrapup, wrapupDue, wrapupState } from "@/lib/live/wrapup";
import { uuid } from "@/lib/pipeline/input";
import { isAdmin } from "@/lib/pipeline/security";

// Polled by the live call page every few seconds. Refreshes the draft in the
// background when there's new transcript and the last one is stale. Never builds.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!live.enabled() || !uuid.test(id) || !await isAdmin()) return new Response("Not found", { status: 404 });
  after(() => refreshDraft(id).catch((error) => console.error("draft", String(error))));
  // Once the notetaker has left, draft the after-call list (once).
  if (await wrapupDue(id)) after(() => draftWrapup(id).catch((error) => console.error("wrapup", String(error))));
  const [state, afterCall] = await Promise.all([callState(id), wrapupState(id)]);
  return Response.json({ ...state, afterCall }, { headers: { "Cache-Control": "no-store" } });
}
