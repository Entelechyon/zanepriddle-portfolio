import { live } from "@/lib/live/config";
import { recordReport } from "@/lib/live/builds";
import { parseReport, signatureOk } from "@/lib/live/flow";

// The client repo's Build workflow reports each attempt here, signed with
// LIVE_CALLBACK_SECRET (x-build-signature: hex HMAC-SHA256 of the body).
export async function POST(request: Request) {
  if (!live.enabled()) return new Response("Not found", { status: 404 });
  const body = await request.text();
  if (body.length > 64_000) return new Response("Too large", { status: 413 });
  if (!signatureOk(body, request.headers.get("x-build-signature"), live.callbackSecret())) {
    return new Response("Forbidden", { status: 403 });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const report = parseReport(parsed);
  if (!report) return new Response("Bad request", { status: 400 });
  const step = await recordReport(report);
  return Response.json({ ok: true, step: step.kind === "ignore" ? "ignored" : step.status });
}
