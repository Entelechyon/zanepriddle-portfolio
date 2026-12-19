import { dateLabel, plusDays, today } from "@/lib/pipeline/dates";
import { closable, closeReasons, paymentDays } from "@/lib/pipeline/delivery";
import { mailto, paymentEmail, scopeEmail, usageCheckEmail } from "@/lib/pipeline/delivery-copy";
import { httpsUrl } from "@/lib/pipeline/input";
import type { Entry } from "@/lib/pipeline/store";
import { manageDelivery } from "./delivery-actions";

const button = "rounded border border-stone-500 px-3 py-2 hover:bg-stone-100";
const link = "inline-block rounded border border-stone-500 px-3 py-2 underline hover:bg-stone-100";

export const deliveryResults: Record<string, string> = {
  "bad-payment-link": "Paste a valid HTTPS Stripe payment link.",
  prototype: "First-call test passed. The fee is payable: send the payment link next.",
  "payment-link": "Payment link saved. Open the payment email, check it and send it.",
  "payment-sent": "Payment email recorded as sent.",
  paid: "Payment recorded.",
  "week-done": "Friday outcome recorded. Defect fixes are covered for 14 days.",
  "go-live": "Marked live. The 2-week usage check is due in 14 days.",
  "check-done": "Usage check recorded.",
  retainer: "Retainer started. First monthly check-in is due in 30 days.",
  "retainer-check": "Check-in logged. Next one is due in 30 days.",
  closed: "Closed.",
};

const melbourneDay = (d: Date) => dateLabel(today(d));

function Step({ id, op, label }: { id: string; op: string; label: string }) {
  return <form action={manageDelivery}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="op" value={op} />
    <button className={button}>{label}</button>
  </form>;
}

/** Controls for the stages after "Call booked". Renders nothing before that. */
export function DeliveryControls({ entry }: { entry: Entry }) {
  const { id, status, request } = entry;
  if (!(closable as readonly string[]).includes(status) && status !== "Closed") return null;
  const booking = httpsUrl(process.env.CALCOM_BOOKING_URL);
  const paymentDue = entry.payment_link_sent_at ? plusDays(today(entry.payment_link_sent_at), paymentDays) : null;
  const paymentLate = !!paymentDue && !entry.paid_at && paymentDue < today();

  return <section className="space-y-3 border-t border-stone-200 pt-3">
    <h4 className="font-semibold">Delivery</h4>
    <ul className="text-sm">
      {entry.prototype_at && <li>Prototype shown: {melbourneDay(entry.prototype_at)}
        {entry.week_ends && <> · week ends {dateLabel(entry.week_ends)}</>}</li>}
      {entry.payment_link && <li>Payment link: {entry.payment_link}</li>}
      {paymentDue && <li className={paymentLate ? "font-semibold text-red-800" : ""}>
        {entry.paid_at ? `Paid ${melbourneDay(entry.paid_at)}` : `${paymentLate ? "Payment overdue" : "Payment due"}: ${dateLabel(paymentDue)}`}</li>}
      {entry.week_done_at && <li>Friday: {entry.friday_outcome ?? "done"} ({melbourneDay(entry.week_done_at)})
        {entry.defects_until && <> · defect fixes until {dateLabel(entry.defects_until)}</>}</li>}
      {entry.usage_check_2w_at && <li>2-week check: {melbourneDay(entry.usage_check_2w_at)}</li>}
      {entry.usage_check_4w_at && <li>4-week check: {melbourneDay(entry.usage_check_4w_at)}</li>}
      {entry.retainer_at && <li>Retainer since {melbourneDay(entry.retainer_at)}</li>}
      {entry.closed_at && <li>Closed {melbourneDay(entry.closed_at)}: {entry.close_reason}{entry.close_note && <> ({entry.close_note})</>}</li>}
    </ul>

    <div className="flex flex-wrap gap-2">
      {status === "Teardown sent" && booking && <a className={link}
        href={mailto(request.email, scopeEmail(request.name, booking, entry.review_friday))}>Open scope email</a>}

      {status === "Call booked" && <Step id={id} op="prototype" label="First-call test passed: prototype shown" />}

      {status === "Prototype shown" && !entry.payment_link_sent_at && (entry.payment_link
        ? <>
          <a className={link} href={mailto(request.email, paymentEmail(request.name, entry.payment_link, plusDays(today(), paymentDays)))}>
            Open payment email</a>
          <Step id={id} op="payment-sent" label="I've sent the payment email" />
        </>
        : <form action={manageDelivery} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="op" value="payment-link" />
          <label className="block">Stripe payment link <input type="url" required maxLength={2000} name="payment_link"
            placeholder="https://buy.stripe.com/…" className="w-full rounded border p-2" /></label>
          <button className={button}>Save payment link</button>
        </form>)}

      {entry.payment_link_sent_at && !entry.paid_at && ["Prototype shown", "Week done", "Retainer"].includes(status) &&
        <Step id={id} op="paid" label="Mark paid (checked in Stripe)" />}

      {(status === "Prototype shown" || status === "Paid") && entry.payment_link_sent_at &&
        <form action={manageDelivery} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="op" value="week-done" />
          <label className="block">Friday outcome <select name="outcome" required defaultValue="" className="w-full rounded border p-2">
            <option value="" disabled>Choose</option>
            <option value="Live">Live: all agreed checks pass</option>
            <option value="Assisted">Assisted: a person approves uncertain outputs</option>
            <option value="Held">Held: a material failure, stays in safe mode</option>
          </select></label>
          <button className={button}>Record Friday outcome</button>
        </form>}

      {status === "Week done" && (entry.friday_outcome === "Assisted" || entry.friday_outcome === "Held") &&
        <Step id={id} op="go-live" label="Friday checks now pass: mark live" />}

      {status === "Week done" && <>
        {!entry.usage_check_2w_at && <>
          <a className={link} href={mailto(request.email, usageCheckEmail(request.name, 2))}>Open 2-week check email</a>
          <Step id={id} op="check-2" label="2-week check done" />
        </>}
        {entry.usage_check_2w_at && !entry.usage_check_4w_at && <>
          <a className={link} href={mailto(request.email, usageCheckEmail(request.name, 4))}>Open 4-week check email</a>
          <Step id={id} op="check-4" label="4-week check done" />
        </>}
        <Step id={id} op="retainer" label="Start retainer" />
      </>}

      {status === "Retainer" && <Step id={id} op="retainer-check" label="Log monthly check-in" />}
    </div>

    {(closable as readonly string[]).includes(status) && <details>
      <summary className="cursor-pointer text-sm">Close with a reason</summary>
      <form action={manageDelivery} className="mt-2 grid max-w-md gap-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="op" value="close" />
        <label className="block">Reason <select name="reason" required className="w-full rounded border p-2" defaultValue="">
          <option value="" disabled>Choose a reason</option>
          {closeReasons.map((r) => <option key={r} value={r}>{r}</option>)}
        </select></label>
        <label className="block">Note (optional) <input name="note" maxLength={500} className="w-full rounded border p-2" /></label>
        <button className={button}>Close this client</button>
      </form>
    </details>}
  </section>;
}
