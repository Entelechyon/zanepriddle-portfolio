import { dateLabel } from "./dates";

// Delivery emails open in Zane's own mail app (mailto links on /admin/pipeline),
// so he reads and edits each one before it goes. Nothing here sends by itself.

type Draft = { subject: string; body: string };
const first = (name: string) => name.split(/\s+/)[0] || name;
const signoff = "\n\nZane Priddle\nBuilt-In Growth\nzanepriddle.com";

export function paymentEmail(name: string, link: string, due: string): Draft {
  return {
    subject: "Your first week: payment link",
    body: `Hi ${first(name)},

Thanks for today. The first version passed the test we agreed, so here's the payment link for the first week:
${link}

Payment is due by ${dateLabel(due)}.

What happens next:
- I finish the agreed scope within two business days. Most of it will be done tonight.
- Each check-in, you click through it yourself and tell me what's wrong.
- At the end of the week you get a short runbook: what it does, how to check it, and how to switch it off.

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

If it's working and you'd like it kept right as things change, I can look after it monthly: a check of live output, a retest after any change or AI model update, alerts if errors or running costs drift, and one improvement a month from your list. It's optional, and I'll quote it before you decide.` : ""}` + signoff,
  };
}

export function mailto(to: string, draft: Draft) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}
