import { dateLabel } from "./dates";
import { defectDays, firstWeekPrice, retainerPrice } from "./offer";

// Delivery emails open in Zane's own mail app (mailto links on /admin/pipeline),
// so he reads and edits each one before it goes. Nothing here sends by itself.

type Draft = { subject: string; body: string };
const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const signoff = "\n\nZane Priddle\nBuilt-In Growth\nzanepriddle.com";

/** After they reply to the review: the written scope and the booking link. */
export function scopeEmail(name: string, booking: string, friday: string | null): Draft {
  return {
    subject: "Your first week: what we'd build",
    body: `Hi ${first(name)},

Thanks for getting back to me. Attached is a one-page sheet with exactly what we'd build${friday ? ` (by Friday, ${friday})` : ""}, the test we'll run on our first call, what you'll have by Friday, and what I need from you.

Please read it and reply "agreed" if it's right, or tell me what to change. Then book the first session here:
${booking}

So there are no surprises:
- It's a 90-minute working session, not a sales call. We build a rough working version together on your real examples.
- If it passes the test on the sheet, the first week is ${firstWeekPrice} (no GST), and I send a payment link afterwards. If it doesn't, you owe nothing.
- Before the call, please find 3 to 5 recent examples of the job, including one awkward one. I'll do the rest of the preparation.
- After the week, optional ongoing support is ${retainerPrice} a month. You own the system either way.` + signoff,
  };
}

export function paymentEmail(name: string, link: string, due: string): Draft {
  return {
    subject: "Your first week: payment link",
    body: `Hi ${first(name)},

Thanks for today. The first version passed the test we agreed, so here's the payment link for the first week:
${link}

Payment is due by ${dateLabel(due)}.

What happens next:
- I finish the agreed scope within two business days. Most of it will be done tonight.
- At each check-in, you click through it yourself and tell me what's wrong.
- On Friday we run the second test on the sheet. You get a short runbook: what it does, how to check it, and how to switch it off.
- For ${defectDays} days after Friday, I fix any defect in the agreed work at no charge.

Anything new that comes up goes on a list for later, so the week stays on the job we agreed.` + signoff,
  };
}

export function usageCheckEmail(name: string, weeks: 2 | 4): Draft {
  return {
    subject: `${weeks}-week check: how is it running?`,
    body: `Hi ${first(name)},

It's been ${weeks} weeks since handover, so I'd like to check the system is still earning its keep. Could you reply with rough numbers for the last week?

1. How many times did the job come up?
2. How many minutes did each one take you, if any?
3. How many went wrong or needed fixing by hand?
4. Anything it should do that it doesn't, or anything that annoys you?

I'll compare them with the numbers we wrote down on the first call and send you the before and after.${weeks === 4 ? `

If it's earning its keep and you'd like me to keep it that way, ongoing support is ${retainerPrice} a month, cancel any time. Each month I check a sample of its recent work, retest it after changes and updates, watch for errors and unusual running costs, reply within one business day, and make one improvement (up to an hour), with a short report. The first thing I'd improve is [your recommendation].` : ""}` + signoff,
  };
}

export function mailto(to: string, draft: Draft) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}
