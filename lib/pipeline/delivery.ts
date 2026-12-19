import { db } from "./db";
import { addBusinessDays, plusDays, today } from "./dates";

// Delivery stages after "Call booked". Each step is one guarded UPDATE, so a
// stale tab or a double click can't move an entry twice or skip a stage.
// Payment is checked by hand in Stripe: there is no webhook.

export const paymentDays = 7; // terms sheet: payment due within 7 days
export const weekBusinessDays = 5; // terms sheet: the week ends five business days after the first session
export const scopeBusinessDays = 2; // page promise: agreed scope done within two business days

export const closeReasons = [
  "Done-test not met on the first call (no charge)",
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

/** The done-test passed on the first call: the fee is now payable. */
export function showPrototype(id: string) {
  const day = today();
  return update(`UPDATE teardown_entries SET status='Prototype shown', prototype_at=now(), week_ends=$2,
    next_action='Paste the Stripe payment link, then send the payment email', due_date=$3, updated_at=now()
    WHERE id=$1 AND status='Call booked' AND contact_stopped_at IS NULL`,
  [id, addBusinessDays(day, weekBusinessDays), day]);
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

/** Go/no-go passed, runbook handed over. */
export function weekDone(id: string) {
  return update(`UPDATE teardown_entries SET status='Week done', week_done_at=now(), updated_at=now(),
    next_action='Send the runbook, then run the 2-week usage check', due_date=$2
    WHERE id=$1 AND status IN ('Prototype shown','Paid') AND payment_link_sent_at IS NOT NULL`,
  [id, plusDays(today(), 14)]);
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
