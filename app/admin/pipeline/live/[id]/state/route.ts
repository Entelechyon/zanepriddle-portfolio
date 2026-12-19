import { after } from "next/server";
import { live } from "@/lib/live/config";
import { callState, refreshDraft } from "@/lib/live/call";
import { uuid } from "@/lib/pipeline/input";
import { isAdmin } from "@/lib/pipeline/security";

// Polled by the live call page every few seconds. Refreshes the draft in the
// background when there's new transcript and the last one is stale. Never builds.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!live.enabled() || !uuid.test(id) || !await isAdmin()) return new Response("Not found", { status: 404 });
  after(() => refreshDraft(id).catch((error) => console.error("draft", String(error))));
  return Response.json(await callState(id), { headers: { "Cache-Control": "no-store" } });
}
