import { timingSafeEqual } from "node:crypto";
import { handle } from "../src/switch.ts";
import type { JobInput } from "../src/types.ts";

// POST /api/run with JSON { id, message, receivedAt?, from?, subject?, context? }
// and an x-job-secret header.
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
  const { id, message, receivedAt, from, subject, context } = body as Record<string, unknown>;
  if (typeof id !== "string" || typeof message !== "string" || message.length > 20_000) return null;
  if (from !== undefined && typeof from !== "string") return null;
  if (subject !== undefined && typeof subject !== "string") return null;
  if (receivedAt !== undefined && (typeof receivedAt !== "string" || Number.isNaN(Date.parse(receivedAt)))) return null;
  if (context !== undefined && (typeof context !== "object" || context === null || Array.isArray(context))) return null;
  return {
    id,
    message,
    receivedAt: typeof receivedAt === "string" ? receivedAt : new Date().toISOString(),
    ...(from ? { from } : {}),
    ...(subject ? { subject } : {}),
    ...(context ? { context: context as JobInput["context"] } : {}),
  };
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
