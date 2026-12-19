import { live } from "@/lib/live/config";
import { secureEqual } from "@/lib/pipeline/security";
import { dueForReadiness, readiness } from "@/lib/live/workspace";
import { archiveEndedCalls, purgeRecordings } from "@/lib/live/recordings";

// Run every 15 minutes by .github/workflows/live-readiness.yml. Checks each
// call starting in the next 20 to 50 minutes and sends the result to Zane's phone.
export async function POST(request: Request) {
  const secret = live.cronSecret();
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!live.enabled() || secret.length < 32 || !secureEqual(given, secret)) return new Response("Not found", { status: 404 });
  const due = await dueForReadiness();
  const results = [];
  for (const id of due) {
    const checks = await readiness(id).catch((error) => [{ name: "Readiness check", ok: false, detail: String(error) }]);
    results.push({ id, ready: checks.every((c) => c.ok) });
  }
  // Same 15-minute job: save finished call videos to private storage, and delete expired recordings.
  const saved = await archiveEndedCalls().catch((error) => (console.error("archive", String(error)), 0));
  const purged = await purgeRecordings().catch((error) => (console.error("purge", String(error)), 0));
  return Response.json({ checked: results.length, results, saved, purged });
}
