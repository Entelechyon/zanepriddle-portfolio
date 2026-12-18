"use server";

import { redirect } from "next/navigation";
import { canAccess, passwordValid, startSession } from "@/lib/pipeline/auth";
import {
  getOpportunity, logEvent, moveTo, nextFreeTeardownWeek, updateOpportunity, type Opportunity,
} from "@/lib/pipeline/db";
import {
  acceptedEmail, declineEmail, missingInfoEmail, sendToEnquirer, teardownEmail,
} from "@/lib/pipeline/emails";
import { retriage } from "@/lib/pipeline/intake";
import { CLOSE_REASONS, isStage, stage } from "@/lib/pipeline/stages";
import { addDays, isoDate } from "@/lib/workdays";

function field(form: FormData, name: string) {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** Checks access, runs the step, then returns to the entry with a message. */
async function onEntry(form: FormData, step: (o: Opportunity) => Promise<string>) {
  const id = field(form, "id");
  const token = field(form, "t") || null;
  if (!(await canAccess(id, token))) redirect("/pipeline/login");
  const entry = await getOpportunity(id);
  if (!entry) redirect("/pipeline");

  let msg: string;
  try {
    msg = await step(entry);
  } catch (err) {
    console.error("Pipeline step failed", err);
    msg = `Didn't work: ${err instanceof Error ? err.message : String(err)}`;
  }
  const query = new URLSearchParams({ msg, ...(token ? { t: token } : {}) });
  redirect(`/pipeline/${id}?${query}`);
}

export async function login(form: FormData) {
  if (!passwordValid(field(form, "password"))) redirect("/pipeline/login?wrong=1");
  await startSession();
  redirect("/pipeline");
}

export async function accept(form: FormData) {
  await onEntry(form, async (o) => {
    const week = o.teardown_week ?? (await nextFreeTeardownWeek());
    const sent = await sendToEnquirer(o, acceptedEmail(o, week, field(form, "note")));
    await moveTo(o.id, "teardown_queued", { teardown_week: week, due_on: isoDate(addDays(new Date(`${week}T00:00:00Z`), 4)) });
    await logEvent(o.id, "accepted", `Teardown week of ${week}. ${sent}`);
    return `Accepted. Teardown week of ${week}.`;
  });
}

export async function askForInfo(form: FormData) {
  await onEntry(form, async (o) => {
    const questions = field(form, "questions");
    if (!questions) return "Add at least one question first.";
    const sent = await sendToEnquirer(o, missingInfoEmail(o, questions, field(form, "note")));
    await moveTo(o.id, "accepted");
    await logEvent(o.id, "asked for info", sent);
    return "Questions sent. Queue the teardown once they reply.";
  });
}

export async function decline(form: FormData) {
  await onEntry(form, async (o) => {
    const sent = form.get("send") === "yes" ? await sendToEnquirer(o, declineEmail(o, field(form, "note"))) : "No email sent";
    await moveTo(o.id, "closed", { closed_reason: "Not a fit", teardown_week: null });
    await logEvent(o.id, "declined", sent);
    return "Declined and closed.";
  });
}

export async function sendTeardown(form: FormData) {
  await onEntry(form, async (o) => {
    const url = field(form, "video_url");
    if (!/^https:\/\/\S+$/.test(url)) return "Paste the video's https:// link first.";
    const sent = await sendToEnquirer(o, teardownEmail(o, url, field(form, "note")));
    await moveTo(o.id, "delivered", { video_url: url });
    await logEvent(o.id, "teardown sent", sent);
    return "Teardown sent.";
  });
}

export async function rerunTriage(form: FormData) {
  await onEntry(form, async (o) => {
    await retriage(o.id);
    return "Triage run again.";
  });
}

export async function updateEntry(form: FormData) {
  await onEntry(form, async (o) => {
    const key = field(form, "stage");
    if (!isStage(key)) return "Pick a stage.";
    const nextAction = field(form, "next_action");
    const due = field(form, "due_on");
    const reason = field(form, "closed_reason");
    const note = field(form, "note");
    if (key !== "closed" && (!nextAction || !/^\d{4}-\d{2}-\d{2}$/.test(due))) {
      return "Every open entry needs a next action and a due date.";
    }
    if (key === "closed" && !CLOSE_REASONS.includes(reason as (typeof CLOSE_REASONS)[number])) {
      return "Pick a reason for closing it.";
    }
    const undelivered = ["new", "awaiting_review", "accepted", "teardown_queued"].includes(o.stage);
    await updateOpportunity(o.id, {
      stage: key,
      next_action: key === "closed" ? "" : nextAction,
      due_on: key === "closed" ? null : due,
      closed_reason: key === "closed" ? reason : null,
      // Closing before the teardown frees its slot for someone else that week.
      ...(key === "closed" && undelivered ? { teardown_week: null } : {}),
    });
    const changes = [
      key !== o.stage && `Stage: ${stage(key).label}`,
      key === "closed" && `Reason: ${reason}`,
      key !== "closed" && nextAction !== o.next_action && `Next: ${nextAction}`,
      key !== "closed" && due !== o.due_on && `Due: ${due}`,
    ].filter(Boolean).join(". ");
    if (changes) await logEvent(o.id, "updated", changes);
    if (note) await logEvent(o.id, "note", note);
    return changes || note ? "Saved." : "Nothing changed.";
  });
}
