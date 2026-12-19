// Cal.com booking webhooks. Pure: checks the signature and pulls out what the
// workspace needs. Cal.com signs the raw body with HMAC-SHA256 (hex) in the
// x-cal-signature-256 header.
import { createHmac, timingSafeEqual } from "node:crypto";

export function calSignatureOk(body: string, signature: string | null, secret: string): boolean {
  if (Buffer.byteLength(secret) < 16 || !signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(body).digest(), Buffer.from(signature, "hex"));
}

export type Booking = { trigger: string; uid: string; startTime: string; emails: string[]; meetingUrl: string | null };

const https = (v: unknown) => (typeof v === "string" && /^https:\/\/\S+$/.test(v) && v.length < 500 ? v : null);

export function parseBooking(body: unknown): Booking | null {
  if (!body || typeof body !== "object") return null;
  const { triggerEvent, payload } = body as { triggerEvent?: unknown; payload?: Record<string, unknown> };
  if (typeof triggerEvent !== "string" || !payload || typeof payload !== "object") return null;
  const uid = typeof payload.uid === "string" ? payload.uid.slice(0, 200) : "";
  const startTime = typeof payload.startTime === "string" && !Number.isNaN(Date.parse(payload.startTime)) ? payload.startTime : "";
  const attendees = Array.isArray(payload.attendees) ? payload.attendees : [];
  const emails = attendees.map((a) => (a && typeof a === "object" ? (a as { email?: unknown }).email : null))
    .filter((e): e is string => typeof e === "string" && e.includes("@") && e.length < 320);
  const metadata = payload.metadata && typeof payload.metadata === "object" ? (payload.metadata as Record<string, unknown>) : {};
  const meetingUrl = https(metadata.videoCallUrl) ?? https(payload.location);
  if (!uid || !startTime) return null;
  return { trigger: triggerEvent, uid, startTime, emails, meetingUrl };
}
