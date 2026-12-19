import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { db, transaction } from "./db";
import { pipeline } from "./config";
import { replyDue } from "./dates";
import { getEntry, type Entry, type MailKind } from "./store";
import { makeToken, signingReady, tokenExpiry } from "./security";
import { acceptedCopy, declinedCopy, intakeAlert, intakeConfirmation, teardownCopy } from "./email-copy";

export function testMail() { return process.env.PIPELINE_EMAIL_MODE === "test"; }
export function productionMail() {
  return process.env.VERCEL_ENV === "production" && !testMail();
}
function origin() {
  // Never derive a signed URL from a browser-supplied Host header.
  if (productionMail()) return "https://zanepriddle.com";
  const value = process.env.PIPELINE_TEST_ORIGIN ?? (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "");
  try {
    const u = new URL(value);
    if ((u.protocol === "https:" || (u.protocol === "http:" && u.hostname === "127.0.0.1"))
      && !u.username && !u.password) return u.origin;
  } catch { /* no configured test URL */ }
  return null;
}
function contact() { return process.env.TEARDOWN_TO_EMAIL || "zane@zanepriddle.com"; }
export function followupReady(kind: "accept" | "decline" | "teardown") {
  if (!process.env.RESEND_API_KEY ||
      (!testMail() && !(productionMail() && process.env.PIPELINE_EMAIL_MODE === "live"))) return false;
  if (kind === "accept") return Boolean(origin() && signingReady());
  return true;
}

function payload(entry: Entry, kind: MailKind) {
  const req = entry.request;
  if (entry.contact_stopped_at && kind !== "alert") return null;
  const isAlert = kind === "alert";
  const isIntake = isAlert || kind === "confirmation";
  if (testMail() && !req.email.toLowerCase().endsWith(".test")) return null;
  if (isIntake ? !testMail() && !productionMail()
    : !followupReady(kind === "accepted" ? "accept" : kind === "declined" ? "decline" : "teardown")) return null;
  const from = testMail() ? "Built-In Growth Test <onboarding@resend.dev>"
    : process.env.TEARDOWN_FROM_EMAIL || "Zane Priddle <zane@zanepriddle.com>";
  const to = testMail() ? "delivered@resend.dev" : isAlert ? contact() : req.email;
  const reply_to = testMail() ? undefined : isAlert ? req.email : contact();

  const copy = copyFor(entry, kind);
  if (!copy) return null;
  return { from, to: [to], reply_to, ...copy };
}

function copyFor(entry: Entry, kind: MailKind) {
  const req = entry.request;
  const base = origin();
  if (kind === "alert") {
    const decisions = base && signingReady() ? (["accept", "decline"] as const).map((decision) => {
      const token = makeToken(entry.id, decision, tokenExpiry(entry.created_at, pipeline.decisionDays));
      return `${decision === "accept" ? "Accept" : "Not a fit"}: ${base}/admin/pipeline/decision?token=${token}`;
    }) : [];
    if (base) decisions.push(`Pipeline: ${base}/admin/pipeline#${entry.id}`);
    return intakeAlert(req, decisions);
  } else if (kind === "confirmation") {
    return intakeConfirmation(req, entry.created_at);
  } else if (kind === "accepted") {
    if (!base || !signingReady() || !entry.decided_at || !entry.teardown_week) return null;
    const token = makeToken(entry.id, "questionnaire", tokenExpiry(entry.decided_at, pipeline.questionnaireDays));
    return acceptedCopy(req.name, entry.teardown_week, `${base}/teardown/questionnaire?token=${token}`, contact());
  } else if (kind === "declined") {
    return declinedCopy(req.name, contact());
  } else {
    if (!entry.video_url) return null;
    const review = entry.review_finding ? {
      fix: entry.review_finding,
      improvements: entry.review_improvements ?? [],
      week: entry.review_friday && entry.review_proof ? { friday: entry.review_friday, proof: entry.review_proof } : null,
    } : null;
    return teardownCopy(req.name, entry.video_url, review, contact());
  }
}

const handKinds: MailKind[] = ["accepted", "declined", "teardown"];
export type HandDraft = { to: string; subject: string; text: string };
// The email as the client would get it, for Zane to send from his own mail app
// while automatic follow-up email is off.
export function handDraft(entry: Entry, kind: MailKind): HandDraft | null {
  if (!handKinds.includes(kind) || entry.contact_stopped_at) return null;
  const copy = copyFor(entry, kind);
  return copy ? { to: entry.request.email, subject: copy.subject, text: copy.text } : null;
}

// Zane sent it himself: record it as sent so the next steps open, exactly as a
// Resend delivery would.
export async function markSentByHand(entryId: string, kind: MailKind): Promise<boolean> {
  if (!handKinds.includes(kind)) return false;
  return transaction(async (c) => {
    const r = await c.query(`UPDATE teardown_mail SET sent_at=now(), provider_id='sent by hand', last_error=NULL, lease_until=NULL
      WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL AND first_attempt_at IS NULL RETURNING kind`, [entryId, kind]);
    if (!r.rowCount) return false;
    if (kind === "teardown") await markTeardownSent(c, entryId);
    return true;
  });
}
async function markTeardownSent(c: PoolClient, entryId: string) {
  await c.query(`
    UPDATE teardown_entries SET status='Teardown sent', teardown_sent_at=now(), updated_at=now(),
      next_action='Wait for a reply; if they want the week, send the job sheet and booking link', due_date=$2
    WHERE id=$1 AND status='Teardown queued'
  `, [entryId, replyDue()]);
}

export async function deliver(entryId: string, kind: MailKind): Promise<boolean> {
  const before = (await db().query<{ sent_at: Date | null }>(
    "SELECT sent_at FROM teardown_mail WHERE entry_id=$1 AND kind=$2", [entryId, kind],
  )).rows[0];
  if (!before) return false;
  if (before.sent_at) return true;
  const apiKey = process.env.RESEND_API_KEY;
  const entry = await getEntry(entryId);
  const message = entry && payload(entry, kind);
  if (!apiKey || !message) {
    await db().query(`UPDATE teardown_mail SET last_error='Delivery not configured or allowed for this environment'
      WHERE entry_id=$1 AND kind=$2 AND first_attempt_at IS NULL`, [entryId, kind]);
    return false;
  }

  const body = JSON.stringify(message);
  const payloadHash = createHash("sha256").update(body).digest("hex");

  // Resend's idempotency keys live for 24 hours. Stop at 23h of uncertainty;
  // don't blindly send again after that. The lease prevents parallel dispatch.
  const claim = await db().query(`
    UPDATE teardown_mail SET first_attempt_at=COALESCE(first_attempt_at,now()), lease_until=now()+interval '1 minute',
      payload_sha256=COALESCE(payload_sha256,$3),
      last_error='Attempt awaiting provider confirmation'
    WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL
      AND (kind<>'confirmation' OR EXISTS (SELECT 1 FROM teardown_mail alert WHERE alert.entry_id=$1 AND alert.kind='alert' AND alert.sent_at IS NOT NULL))
      AND (kind='alert' OR EXISTS (SELECT 1 FROM teardown_entries WHERE id=$1 AND contact_stopped_at IS NULL))
      AND (lease_until IS NULL OR lease_until < now())
      AND (first_attempt_at IS NULL OR first_attempt_at > now()-interval '23 hours')
      AND (first_attempt_at IS NULL OR payload_sha256=$3)
    RETURNING kind
  `, [entryId, kind, payloadHash]);
  if (!claim.rowCount) {
    await db().query(`UPDATE teardown_mail SET last_error='Retry window closed; verify in Resend before acting'
      WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL AND first_attempt_at <= now()-interval '23 hours'`, [entryId, kind]);
    await db().query(`UPDATE teardown_mail SET last_error='Email details changed or original details are unavailable; verify in Resend before acting'
      WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL
        AND (lease_until IS NULL OR lease_until < now())
        AND first_attempt_at > now()-interval '23 hours'
        AND payload_sha256 IS DISTINCT FROM $3`, [entryId, kind, payloadHash]);
    return false;
  }
  let providerId: string;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `pipeline/${entryId}/${kind}` },
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      await recordFailure(entryId, kind, `Resend status ${response.status}`);
      return false;
    }
    const data = await response.json() as { id?: unknown };
    if (typeof data.id !== "string" || !data.id) throw new Error("Missing delivery ID");
    providerId = data.id;
  } catch {
    await recordFailure(entryId, kind, "No confirmed response from Resend");
    return false;
  }
  await transaction(async (c) => {
    await c.query(`UPDATE teardown_mail SET sent_at=now(), provider_id=$3, last_error=NULL, lease_until=NULL
      WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL`, [entryId, kind, providerId]);
    if (kind === "teardown") await markTeardownSent(c, entryId);
  });
  return true;
}
async function recordFailure(id: string, kind: MailKind, error: string) {
  await db().query("UPDATE teardown_mail SET last_error=$3, lease_until=NULL WHERE entry_id=$1 AND kind=$2 AND sent_at IS NULL",
    [id, kind, error]);
}
