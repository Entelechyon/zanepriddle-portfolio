import { timingSafeEqual } from "node:crypto";
import { handle, mode } from "../src/switch.ts";
import type { JobInput } from "../src/job.ts";

// POST /api/run with JSON { id, from, message } and an x-job-secret header.
// Whatever triggers the job (a form, a mail rule, Zapier, a cron) calls this.

function allowed(header: string | null) {
  const secret = process.env.JOB_WEBHOOK_SECRET ?? "";
  if (secret.length < 32 || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

function parse(body: unknown): JobInput | null {
  if (!body || typeof body !== "object") return null;
  const { id, from, message } = body as Record<string, unknown>;
  if (typeof id !== "string" || typeof from !== "string" || typeof message !== "string") return null;
  if (message.length > 20_000) return null;
  return { id, from, message };
}

export async function POST(request: Request) {
  if (!allowed(request.headers.get("x-job-secret"))) return new Response("Forbidden", { status: 403 });
  const input = parse(await request.json().catch(() => null));
  if (!input) return new Response("Bad request", { status: 400 });
  try {
    return Response.json(await handle(input));
  } catch (error) {
    console.error(JSON.stringify({ at: new Date().toISOString(), id: input.id, error: String(error) }));
    return new Response("Failed; see logs", { status: 500 });
  }
}

/** Health check for the deploy rehearsal and the runbook's two-minute check. Says nothing secret. */
export function GET() {
  return Response.json({ ok: true, mode: mode() });
}
