import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Two ways into the private pipeline:
// - Zane signs in at /pipeline/login with PIPELINE_PASSWORD (a signed cookie, 30 days).
// - Each new-enquiry email carries a signed link that opens that one entry only.

const COOKIE = "pipeline_session";
const SESSION_DAYS = 30;

function secret() {
  const s = process.env.PIPELINE_SECRET;
  if (!s || s.length < 16) throw new Error("PIPELINE_SECRET must be set (16+ characters)");
  return s;
}

export function authConfigured() {
  return Boolean(process.env.PIPELINE_PASSWORD && (process.env.PIPELINE_SECRET?.length ?? 0) >= 16);
}

function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function entryToken(id: string) {
  return sign(`entry:${id}`);
}

export function entryTokenValid(id: string, token: string | undefined | null) {
  return Boolean(token) && authConfigured() && same(entryToken(id), token!);
}

export function passwordValid(password: string) {
  const expected = process.env.PIPELINE_PASSWORD;
  return Boolean(expected) && same(sign(`pw:${password}`), sign(`pw:${expected}`));
}

export async function startSession() {
  const expires = Date.now() + SESSION_DAYS * 864e5;
  (await cookies()).set(COOKIE, `${expires}.${sign(`session:${expires}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/pipeline",
    expires: new Date(expires),
  });
}

export async function hasSession() {
  if (!authConfigured()) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expires, mac] = value.split(".");
  return Number(expires) > Date.now() && Boolean(mac) && same(sign(`session:${expires}`), mac);
}

/** True when the visitor may see and act on this entry. */
export async function canAccess(id: string, token?: string | null) {
  return (await hasSession()) || entryTokenValid(id, token);
}
