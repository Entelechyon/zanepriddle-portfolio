import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { dayMs } from "./dates";
import { uuid } from "./input";

type Purpose = "accept" | "decline" | "questionnaire" | "admin";
const cookieName = "growth_pipeline";
const maxSessionMs = 8 * 60 * 60 * 1000;
export const tokenExpiry = (date: Date, days: number) => date.valueOf() + days * dayMs;

export function secureEqual(a: string, b: string) {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function key() {
  const secret = process.env.PIPELINE_SIGNING_SECRET;
  return secret && Buffer.byteLength(secret) >= 32 ? secret : null;
}
function adminPassword() {
  const password = process.env.PIPELINE_ADMIN_PASSWORD;
  return password && Buffer.byteLength(password) >= 32 ? password : null;
}
function signature(payload: string, purpose: Purpose) {
  const secret = key();
  if (!secret) return null;
  const h = createHmac("sha256", secret).update(payload);
  if (purpose === "admin") {
    const password = adminPassword();
    if (!password) return null;
    h.update("\0" + password);
  }
  return h.digest("base64url");
}
export function makeToken(id: string, purpose: Purpose, expires: number) {
  const payload = [purpose, id, expires].join(".");
  const sig = signature(payload, purpose);
  if (!sig) throw new Error("Pipeline signing not configured");
  return payload + "." + sig;
}
export function readToken(token: unknown, purpose: Purpose) {
  if (typeof token !== "string" || token.length > 160) return null;
  const [actual, id, expires, sig, extra] = token.split(".");
  if (extra !== undefined || actual !== purpose || !id || !sig ||
      !(purpose === "admin" ? id === "session" : uuid.test(id)) ||
      !/^\d{13}$/.test(expires ?? "") || Number(expires) <= Date.now()) return null;
  const expected = signature([actual, id, expires].join("."), purpose);
  return expected && secureEqual(sig, expected) ? id : null;
}
export function signingReady() { return key() !== null; }
export async function isAdmin() {
  return readToken((await cookies()).get(cookieName)?.value, "admin") === "session";
}
export async function startSession(password: unknown) {
  const expected = adminPassword();
  if (!expected || !key() || typeof password !== "string" || password.length > 512 || !secureEqual(password, expected)) return false;
  (await cookies()).set(cookieName, makeToken("session", "admin", Date.now() + maxSessionMs), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin/pipeline",
    maxAge: maxSessionMs / 1000,
  });
  return true;
}
export async function endSession() {
  (await cookies()).set(cookieName, "", { path: "/admin/pipeline", maxAge: 0 });
}
export function decisionToken(token: unknown) {
  const accept = readToken(token, "accept");
  const decline = accept ? null : readToken(token, "decline");
  return accept ? { id: accept, decision: "accept" as const }
    : decline ? { id: decline, decision: "decline" as const } : null;
}
