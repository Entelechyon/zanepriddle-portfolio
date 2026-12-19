import { live } from "@/lib/live/config";
import { recordRecallLine } from "@/lib/live/call";
import { parseTranscriptEvent, recallSignatureOk } from "@/lib/live/recall-core";

// Recall.ai real-time transcript webhook. The path token picks the call; the
// workspace-secret signature (RECALL_WEBHOOK_SECRET) proves it's Recall.
// Lines are stored only while the call is recording (after consent).
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!live.enabled() || !live.recallWebhookSecret() || !/^[0-9a-f]{48}$/.test(token)) return new Response("Not found", { status: 404 });
  const body = await request.text();
  if (body.length > 200_000) return new Response("Too large", { status: 413 });
  const h = request.headers;
  const ok = recallSignatureOk(body, {
    id: h.get("webhook-id") ?? h.get("svix-id"),
    timestamp: h.get("webhook-timestamp") ?? h.get("svix-timestamp"),
    signature: h.get("webhook-signature") ?? h.get("svix-signature"),
  }, live.recallWebhookSecret());
  if (!ok) return new Response("Forbidden", { status: 403 });
  let line;
  try {
    line = parseTranscriptEvent(JSON.parse(body));
  } catch {
    line = null;
  }
  // Always 200 for a signed event, so Recall doesn't retry what we chose to skip.
  if (line) await recordRecallLine(token, line.speaker, line.text);
  return Response.json({ ok: true });
}
