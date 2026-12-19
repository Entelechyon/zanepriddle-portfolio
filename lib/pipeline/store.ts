import type { PoolClient } from "pg";
import { db, transaction } from "./db";
import { pipeline } from "./config";
import { nextMonday, plusDays, replyDue } from "./dates";
import type { Questionnaire, TeardownRequest } from "./input";
import type { ReviewSummary } from "./offer";

export const statuses = ["New", "Accepted", "Declined", "Teardown queued", "Teardown sent", "Call booked",
  "Prototype shown", "Paid", "Week done", "Retainer", "Closed"] as const;
export type Status = typeof statuses[number];
export type MailKind = "alert" | "confirmation" | "accepted" | "declined" | "teardown";
export type Entry = {
  id: string; request: TeardownRequest; status: Status; next_action: string; due_date: string | null;
  teardown_week: string | null; created_at: Date; decided_at: Date | null;
  triage_state: string; triage_fit: string | null; triage_first_fix: string | null;
  triage_improvements: string[] | null; triage_one_week: string | null;
  triage_suggested_week: string | null; questionnaire: Questionnaire | null; video_url: string | null; contact_stopped_at: Date | null;
} & Delivery;
export type Delivery = {
  prototype_at: Date | null; week_ends: string | null; payment_link: string | null; payment_link_sent_at: Date | null;
  paid_at: Date | null; week_done_at: Date | null; usage_check_2w_at: Date | null; usage_check_4w_at: Date | null;
  retainer_at: Date | null; closed_at: Date | null; close_reason: string | null; close_note: string | null;
  friday_outcome: "Live" | "Assisted" | "Held" | null; defects_until: string | null;
  /** The one fix first, and why. */
  review_finding: string | null; review_improvements: string[] | null; review_friday: string | null; review_proof: string | null;
};
export type MailRow = { kind: MailKind; sent_at: Date | null; last_error: string | null; first_attempt_at: Date | null; provider_id: string | null };
const columns = `id, request, status, next_action, due_date::text, teardown_week::text, created_at, decided_at,
  triage_state, triage_fit, triage_first_fix, triage_improvements, triage_one_week, triage_suggested_week::text, questionnaire, video_url, contact_stopped_at,
  prototype_at, week_ends::text, payment_link, payment_link_sent_at, paid_at, week_done_at,
  usage_check_2w_at, usage_check_4w_at, retainer_at, closed_at, close_reason, close_note,
  friday_outcome, defects_until::text, review_finding, review_improvements, review_friday, review_proof`;

export async function getEntry(id: string) {
  return (await db().query<Entry>("SELECT " + columns + " FROM teardown_entries WHERE id = $1", [id])).rows[0];
}
export async function listEntries() {
  return (await db().query<Entry>("SELECT " + columns + " FROM teardown_entries ORDER BY due_date NULLS LAST, created_at, id")).rows;
}
export async function listMail() {
  return (await db().query<MailRow & { entry_id: string }>("SELECT entry_id, kind, sent_at, last_error, first_attempt_at, provider_id FROM teardown_mail")).rows;
}
async function enqueue(c: PoolClient, id: string, kinds: MailKind[]) {
  await c.query("INSERT INTO teardown_mail(entry_id,kind) SELECT $1, unnest($2::text[])", [id, kinds]);
}
export async function saveIntake(id: string, request: TeardownRequest) {
  return transaction(async (c) => {
    const result = await c.query(
      "INSERT INTO teardown_entries(id, request, next_action, due_date) VALUES($1,$2,'Review request and decide',$3) ON CONFLICT (id) DO NOTHING",
      [id, request, replyDue()],
    );
    if (result.rowCount === 1) {
      await enqueue(c, id, ["alert", "confirmation"]);
      return "created" as const;
    }
    const same = await c.query("SELECT 1 FROM teardown_entries WHERE id=$1 AND request=$2::jsonb", [id, request]);
    return same.rowCount ? "already_saved" as const : "conflict" as const;
  });
}

async function freeSlot(c: PoolClient, start: string) {
  // Include completed work in the cap. Find the first open slot, not just a count.
  const result = await c.query<{ week: string; slot: number }>(`
    SELECT week::date::text AS week, slot
    FROM generate_series($1::date, $1::date + 364, '7 days'::interval) AS weeks(week)
    CROSS JOIN generate_series(1, $2::int) AS slots(slot)
    LEFT JOIN teardown_entries e ON e.teardown_week = week::date AND e.teardown_slot = slot
    WHERE e.id IS NULL ORDER BY week, slot LIMIT 1
  `, [start, pipeline.weeklyCap]);
  if (!result.rows.length) throw new Error("No available week within 53 weeks");
  return result.rows[0];
}

export async function availableWeeks() {
  return (await db().query<{ week: string }>(`
    SELECT DISTINCT week::date::text AS week
    FROM generate_series($1::date, $1::date + 364, '7 days'::interval) AS weeks(week)
    CROSS JOIN generate_series(1, $2::int) AS slots(slot)
    LEFT JOIN teardown_entries e ON e.teardown_week = week::date AND e.teardown_slot = slot
    WHERE e.id IS NULL ORDER BY week LIMIT 3
  `, [nextMonday(), pipeline.weeklyCap])).rows.map((r) => r.week);
}

export async function decide(id: string, decision: "accept" | "decline") {
  return transaction(async (c) => {
    // All bookings take the same transaction-level lock. The unique constraint
    // independently prevents double booking even if a future writer omits the lock.
    await c.query("SELECT pg_advisory_xact_lock(1860468646)");
    const state = await c.query("SELECT status, contact_stopped_at FROM teardown_entries WHERE id=$1 FOR UPDATE", [id]);
    if (state.rows[0]?.status !== "New" || state.rows[0].contact_stopped_at) return false;
    if (decision === "accept") {
      const { week, slot } = await freeSlot(c, nextMonday());
      await c.query(`UPDATE teardown_entries SET status='Accepted', teardown_week=$2, teardown_slot=$3,
        next_action='Review questionnaire or proceed with intake details', due_date=$4,
        decided_at=now(), updated_at=now() WHERE id=$1`, [id, week, slot, plusDays(week, 4)]);
    } else {
      await c.query(`UPDATE teardown_entries SET status='Declined', next_action='No further work',
        due_date=NULL, decided_at=now(), updated_at=now() WHERE id=$1`, [id]);
    }
    await enqueue(c, id, [decision === "accept" ? "accepted" : "declined"]);
    return true;
  });
}

export async function queue(id: string, answers?: Questionnaire) {
  const result = await db().query(`
    UPDATE teardown_entries SET status='Teardown queued', questionnaire=$2,
      questionnaire_at=CASE WHEN $2::jsonb IS NULL THEN NULL ELSE now() END,
      next_action='Record and send teardown', updated_at=now()
    WHERE id=$1 AND contact_stopped_at IS NULL AND (status='Accepted' OR (status='Teardown queued' AND video_url IS NULL AND questionnaire IS NULL AND $2::jsonb IS NOT NULL))
  `, [id, answers ?? null]);
  return result.rowCount === 1;
}

export async function prepareTeardown(id: string, url: string, review: ReviewSummary) {
  return transaction(async (c) => {
    const r = await c.query(`UPDATE teardown_entries SET video_url=$2, review_finding=$3, review_friday=$4, review_proof=$5, review_improvements=$6,
      next_action='Send saved teardown video', updated_at=now()
      WHERE id=$1 AND status='Teardown queued' AND video_url IS NULL AND contact_stopped_at IS NULL
        AND EXISTS (SELECT 1 FROM teardown_mail WHERE entry_id=$1 AND kind='accepted' AND sent_at IS NOT NULL)
      RETURNING id`, [id, url, review.fix, review.week?.friday ?? null, review.week?.proof ?? null, review.improvements]);
    if (!r.rowCount) return false;
    await enqueue(c, id, ["teardown"]);
    return true;
  });
}

export async function markBooked(id: string) {
  return (await db().query(`UPDATE teardown_entries SET status='Call booked', due_date=NULL,
    next_action='Prepare for the booked call', call_booked_at=now(), updated_at=now()
    WHERE id=$1 AND status='Teardown sent'`, [id])).rowCount === 1;
}

export async function stopContact(id: string) {
  await db().query(`UPDATE teardown_entries SET contact_stopped_at=now(), next_action='Do not contact',
    due_date=NULL, updated_at=now() WHERE id=$1 AND contact_stopped_at IS NULL`, [id]);
}
