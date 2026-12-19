"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { live } from "@/lib/live/config";
import { provision } from "@/lib/live/workspace";
import { decisionToken, endSession, isAdmin, startSession } from "@/lib/pipeline/security";
import { decide, markBooked, prepareTeardown, queue, stopContact, type MailKind } from "@/lib/pipeline/store";
import { httpsUrl, uuid } from "@/lib/pipeline/input";
import { deliver, followupReady, markSentByHand } from "@/lib/pipeline/mail";
import { parseReview } from "@/lib/pipeline/offer";

const path = "/admin/pipeline";
function done(message: string, id?: string): never {
  redirect(`${path}?result=${encodeURIComponent(message)}${id ? "#" + id : ""}`);
}
async function requireAdmin() {
  if (!await isAdmin()) redirect(path);
}
export async function login(form: FormData) {
  const token = form.get("token");
  const destination = decisionToken(token) ? `${path}/decision?token=${encodeURIComponent(String(token))}` : path;
  if (!await startSession(form.get("password"))) {
    redirect(destination + (destination.includes("?") ? "&" : "?") + "login=failed");
  }
  redirect(destination);
}

export async function logout() {
  await endSession();
  redirect(path);
}

export async function recordDecision(form: FormData) {
  await requireAdmin();
  const token = form.get("token");
  const action = token ? decisionToken(token) : { id: String(form.get("id")), decision: form.get("decision") };
  if (!action || !uuid.test(action.id) || (action.decision !== "accept" && action.decision !== "decline")) done("invalid");
  const { id, decision } = action;
  let changed: boolean;
  try {
    changed = await decide(id, decision);
  } catch {
    done("error", id);
  }
  if (!changed) done("unchanged", id);
  // With automatic follow-up email off, the decision still saves; Zane sends the email by hand.
  if (!followupReady(decision)) done(decision === "accept" ? "accepted-by-hand" : "declined-by-hand", id);
  const sent = await deliver(id, decision === "accept" ? "accepted" : "declined").catch(() => false);
  done(sent ? "decision-sent" : "decision-pending", id);
}

export async function manageEntry(form: FormData) {
  await requireAdmin();
  const id = form.get("id");
  if (typeof id !== "string" || !uuid.test(id)) done("invalid");
  const op = form.get("op");
  if (op === "queue") {
    const changed = await queue(id).catch(() => false);
    done(changed ? "queued" : "unchanged", id);
  }
  if (op === "booked") {
    const changed = await markBooked(id).catch(() => false);
    // Make the live-call workspace in the background (Cal.com does the same on booking).
    if (changed && live.enabled()) after(() => provision(id).catch((e) => console.error("workspace", e)));
    done(changed ? "booked" : "unchanged", id);
  }
  if (op === "stop") {
    const stopped = await stopContact(id).then(() => true, () => false);
    done(stopped ? "stopped" : "error", id);
  }
  if (op === "send") {
    const url = httpsUrl(form.get("video"));
    if (!url) done("bad-link", id);
    const review = parseReview(form);
    if (review === "invalid") done("bad-offer", id);
    const prepared = await prepareTeardown(id, url, review).catch(() => false);
    if (!prepared) done("unchanged", id);
    if (!followupReady("teardown")) done("review-by-hand", id);
    const sent = await deliver(id, "teardown").catch(() => false);
    done(sent ? "video-sent" : "video-pending", id);
  }
  if (op === "hand-sent") {
    const kind = form.get("kind");
    const marked = await markSentByHand(id, kind as MailKind).catch(() => false);
    done(marked ? "hand-sent" : "unchanged", id);
  }
  if (op === "retry") {
    const kind = form.get("kind");
    const kinds: MailKind[] = ["alert", "confirmation", "accepted", "declined", "teardown"];
    if (!kinds.includes(kind as MailKind)) done("invalid", id);
    let sent = await deliver(id, kind as MailKind).catch(() => false);
    // When retrying the initial alert, finish the original confirmation sequence.
    if (sent && kind === "alert") sent = await deliver(id, "confirmation").catch(() => false);
    done(sent ? "mail-sent" : "mail-pending", id);
  }
  done("invalid", id);
}
