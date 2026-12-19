import { db } from "./db";
import { addBusinessDays, plusDays, today } from "./dates";
import { defectDays } from "./offer";

// Delivery stages after "Call booked". Each step is one guarded UPDATE, so a
// stale tab or a double click can't move an entry twice or skip a stage.
// Payment is checked by hand in Stripe: there is no webhook.

export const paymentDays = 7; // terms sheet: payment due within 7 days
// The first session is day 1 of 5, so a Monday kickoff ends on Friday.
export const weekBusinessDays = 5;
export const scopeBusinessDays = 2; // page promise: agreed scope done within two business days

export const closeReasons = [
  "First-call test not met (no charge)",
  "Didn't book a call",
  "Didn't go ahead after the call",
  "Didn't pay",
  "Handed over, no retainer",
  "Retainer ended",
  "Other",
] as const;
export type CloseReason = typeof closeReasons[number];
export const closable = ["Teardown sent", "Call booked", "Prototype shown", "Paid", "Week done", "Retainer"] as const;

async function update(sql: string, params: unknown[]) {
  return (await db().query(sql, params)).rowCount === 1;
}

/** The first-call test passed: the fee is now payable. */
export function showPrototype(id: string) {
  const day = today();
  return update(`UPDATE teardown_entries SET status='Prototype shown', prototype_at=now(), week_ends=$2,
    next_action='Paste the Stripe payment link, then send the payment email', due_date=$3, updated_at=now()
    WHERE id=$1 AND status='Call booked' AND contact_stopped_at IS NULL`,
  [id, addBusinessDays(day, weekBusinessDays - 1), day]);
}

export function savePaymentLink(id: string, url: string) {
  return update(`UPDATE teardown_entries SET payment_link=$2, next_action='Send the payment email', updated_at=now()
    WHERE id=$1 AND status='Prototype shown' AND payment_link_sent_at IS NULL`, [id, url]);
}

/** Zane sent the payment email from his own inbox. */
export function paymentSent(id: string) {
  const day = today();
  return update(`UPDATE teardown_entries SET payment_link_sent_at=now(), updated_at=now(),
    next_action=CASE WHEN status='Prototype shown'
      THEN 'Finish the agreed scope and book the check-ins' ELSE next_action END,
    due_date=CASE WHEN status='Prototype shown' THEN $2::date ELSE due_date END
    WHERE id=$1 AND payment_link IS NOT NULL AND payment_link_sent_at IS NULL`,
  [id, addBusinessDays(day, scopeBusinessDays)]);
}

/** Checked in Stripe. Late payment after the week is done keeps the later stage. */
export function markPaid(id: string) {
  return update(`UPDATE teardown_entries SET paid_at=now(), updated_at=now(),
    status=CASE WHEN status='Prototype shown' THEN 'Paid' ELSE status END,
    next_action=CASE WHEN status='Prototype shown'
      THEN 'Run the week: daily check-in notes, shadow run, go/no-go on the done-test' ELSE next_action END,
    due_date=CASE WHEN status='Prototype shown' THEN COALESCE(week_ends, due_date) ELSE due_date END
    WHERE id=$1 AND payment_link_sent_at IS NOT NULL AND paid_at IS NULL
      AND status IN ('Prototype shown','Week done','Retainer')`, [id]);
}

export const fridayOutcomes = ["Live", "Assisted", "Held"] as const;
export type FridayOutcome = typeof fridayOutcomes[number];
const afterFriday: Record<FridayOutcome, string> = {
  Live: "Send the runbook, then run the 2-week usage check",
  Assisted: "Watch the approved outputs; move to live when the Friday checks pass",
  Held: "Fix the failures in safe mode, then rerun the Friday acceptance test",
};

/**
 * Friday: Live (all agreed checks pass), Assisted (usable, a person approves
 * uncertain outputs) or Held (a material failure; stays in safe mode). Every
 * outcome starts the 14-day defect-fix window.
 */
export function weekDone(id: string, outcome: FridayOutcome) {
  const day = today();
  return update(`UPDATE teardown_entries SET status='Week done', week_done_at=now(), friday_outcome=$2,
    defects_until=$3, next_action=$4, due_date=$5, updated_at=now()
    WHERE id=$1 AND status IN ('Prototype shown','Paid') AND payment_link_sent_at IS NOT NULL`,
  [id, outcome, plusDays(day, defectDays), afterFriday[outcome],
    outcome === "Live" ? plusDays(day, 14) : addBusinessDays(day, 2)]);
}

/** An Assisted or Held system has passed the Friday checks since. */
export function goLive(id: string) {
  return update(`UPDATE teardown_entries SET friday_outcome='Live', updated_at=now(),
    next_action=$2, due_date=$3
    WHERE id=$1 AND status='Week done' AND friday_outcome IN ('Assisted','Held')`,
  [id, afterFriday.Live, plusDays(today(), 14)]);
}

export function usageCheck(id: string, weeks: 2 | 4) {
  return weeks === 2
    ? update(`UPDATE teardown_entries SET usage_check_2w_at=now(), updated_at=now(),
        next_action='Run the 4-week usage check', due_date=$2
        WHERE id=$1 AND status='Week done' AND usage_check_2w_at IS NULL`, [id, plusDays(today(), 14)])
    : update(`UPDATE teardown_entries SET usage_check_4w_at=now(), updated_at=now(),
        next_action='Offer the retainer or close with a reason', due_date=$2
        WHERE id=$1 AND status='Week done' AND usage_check_2w_at IS NOT NULL AND usage_check_4w_at IS NULL`,
      [id, addBusinessDays(today(), 3)]);
}

export function startRetainer(id: string) {
  return update(`UPDATE teardown_entries SET status='Retainer', retainer_at=now(), updated_at=now(),
    next_action='Monthly check-in: spot-check output, rerun the cases, ship one improvement', due_date=$2
    WHERE id=$1 AND status='Week done'`, [id, plusDays(today(), 30)]);
}

export function retainerCheckIn(id: string) {
  return update(`UPDATE teardown_entries SET updated_at=now(), due_date=$2
    WHERE id=$1 AND status='Retainer'`, [id, plusDays(today(), 30)]);
}

export function closeEntry(id: string, reason: CloseReason, note: string) {
  return update(`UPDATE teardown_entries SET status='Closed', closed_at=now(), close_reason=$2, close_note=NULLIF($3,''),
    next_action='No further work', due_date=NULL, updated_at=now()
    WHERE id=$1 AND status = ANY($4::text[])`, [id, reason, note, [...closable]]);
}
