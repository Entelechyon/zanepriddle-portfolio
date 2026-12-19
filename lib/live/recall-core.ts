// Recall.ai webhooks. Pure: verifies the workspace-secret signature and turns
// a transcript.data event into a line of text. Recall signs
// "<webhook-id>.<webhook-timestamp>.<raw body>" with HMAC-SHA256 using the
// base64 key after "whsec_", and sends "v1,<base64>" entries (space separated).
import { createHmac, timingSafeEqual } from "node:crypto";

export function recallSignatureOk(body: string, headers: { id: string | null; timestamp: string | null; signature: string | null }, secret: string, now = Date.now()): boolean {
  if (!secret.startsWith("whsec_") || !headers.id || !headers.timestamp || !headers.signature) return false;
  const ts = Number(headers.timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 10 * 60) return false;
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  if (key.length < 16) return false;
  const expected = createHmac("sha256", key).update(`${headers.id}.${headers.timestamp}.${body}`).digest();
  return headers.signature.split(" ").some((entry) => {
    const [version, sig] = entry.split(",");
    if (version !== "v1" || !sig) return false;
    const given = Buffer.from(sig, "base64");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export type TranscriptLine = { botId: string | null; speaker: string | null; text: string };

export function parseTranscriptEvent(body: unknown): TranscriptLine | null {
  if (!body || typeof body !== "object") return null;
  const { event, data } = body as { event?: unknown; data?: { data?: { words?: unknown; participant?: { name?: unknown } }; bot?: { id?: unknown } } };
  if (event !== "transcript.data" || !data?.data || !Array.isArray(data.data.words)) return null;
  const text = data.data.words.map((w) => (w && typeof w === "object" && typeof (w as { text?: unknown }).text === "string" ? (w as { text: string }).text : ""))
    .filter(Boolean).join(" ").replace(/\s+([,.!?;:])/g, "$1").trim();
  if (!text) return null;
  const name = data.data.participant?.name;
  return { botId: typeof data.bot?.id === "string" ? data.bot.id : null, speaker: typeof name === "string" ? name.slice(0, 100) : null, text: text.slice(0, 20000) };
}
