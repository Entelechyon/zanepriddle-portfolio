import { dateLabel, replyDue } from "./dates";
import { FIELDS, type TeardownRequest } from "./input";
import { firstWeekPrice, type ReviewSummary } from "./offer";

function replyByDate(now: Date) {
  return dateLabel(replyDue(now)).replace(/ 20\d{2}$/, "");
}

function confirmationText(req: TeardownRequest, created: Date) {
  const firstName = req.name.split(/\s+/)[0];
  return `Hi ${firstName},

Thanks for sending this through. I've got it, and I read every one myself.

Here's what happens next:

1. By ${replyByDate(created)} I'll email to say whether I can help, and which week your review is in.
2. That week you'll get a five-minute video: the one fix I'd make first and why, three other improvements I'd recommend, and what we could build together in one week.
3. If you want it built, we'll book your first week. If not, keep the video and use it.

If you'd like a sharper review, reply to this email with a line or two on any of these. They're optional:

- What made you look at this now?
- What have you already tried, and what happened?
- If that task ran itself, what would you do with the time?

A quick screen recording of you doing the task (Loom or your phone is fine) helps more than anything you could write.

${
    req.updates
      ? "You also asked for the occasional note on systems that save time, so you're on my list. Every email has an unsubscribe link.\n\n"
      : ""
  }Zane Priddle
zanepriddle.com`;
}

type Copy = { subject: string; text: string };

export function intakeAlert(req: TeardownRequest, links: string[]): Copy {
  const details = (Object.keys(FIELDS) as (keyof typeof FIELDS)[]).map((k) => `${FIELDS[k]}:\n${req[k] || "(none given)"}`).join("\n\n")
    + `\n\nMailing list:\n${req.updates ? "Yes, ticked the box" : "No"}`;
  return {
    subject: `Teardown request: ${req.name}${req.website ? ` (${req.website})` : ""}`.slice(0, 400),
    text: [details, ...links].join("\n\n"),
  };
}
export function intakeConfirmation(req: TeardownRequest, created: Date): Copy {
  return { subject: "Got your website and workflow review request", text: confirmationText(req, created) };
}

// Follow-up copy drafted from the onboarding doc for Zane's review. Stays off until
// PIPELINE_EMAIL_MODE=live. No promises about results, no promotions, no list sign-up.
const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
const signoff = (contact: string) => `\n\nZane Priddle\nBuilt-In Growth\n${contact}\n\nReply “stop” if you don’t want further emails about this request.`;

export function acceptedCopy(name: string, week: string, questionnaire: string, contact: string): Copy {
  return {
    subject: `Your free review is booked for the week starting ${dateLabel(week)}`,
    text: `Hi ${first(name)},

Good news: I can help, and your free website and workflow review is booked for the week starting ${dateLabel(week)}.

To make it worth your time, answer a few quick questions before then:
${questionnaire}

You can also just reply to this email with your answers. The more specific you are, the more specific the fix. Rough numbers are fine. Please don’t include passwords or customer details.` + signoff(contact),
  };
}
export function declinedCopy(name: string, contact: string): Copy {
  return {
    subject: "About your review request",
    text: `Hi ${first(name)},

Thanks for sending this through. I’ve read it, and I don’t think I’m the right person for this one, so I won’t put it in the review queue.

I’m glad you asked, and I hope the business has a good year.` + signoff(contact),
  };
}
export function teardownCopy(name: string, video: string, review: ReviewSummary | null, contact: string): Copy {
  // review is null only for an entry saved before the review summary existed.
  const list = review ? [
    `1. The one fix I'd make first: ${review.fix}.`,
    review.improvements.length ? `2. ${review.improvements.length === 1 ? "Another improvement" : `${["", "", "Two", "Three"][review.improvements.length]} other improvements`} I'd recommend:\n${review.improvements.map((i) => `   - ${i}`).join("\n")}` : "",
    review.week ? `${review.improvements.length ? 3 : 2}. What we could build together in one week: by Friday, you'd have ${review.week.friday}.` : "",
  ].filter(Boolean).join("\n") : "";
  const next = review?.week
    ? `It's ${firstWeekPrice} for the week. On our first call, we'll ${review.week.proof}. If I can't get that working on the call, you owe nothing. We'd agree exactly what's in the week, in writing, before it starts.

If that sounds worthwhile, reply and I'll send you exactly what we'll build, what I need from you, and a time for the first call.`
    : `I don't think this one needs a paid build. Use the fix, and reply if you get stuck.`;
  return {
    subject: "Your website and workflow review is ready",
    text: `Hi ${first(name)},

Here’s your website and workflow review, a video of about five minutes:
${video}
${list ? `\nIn it:\n${list}\n\nThere’s one question for you at the end.\n` : ""}
The fix is yours to use, whatever you decide.

${next}` + signoff(contact),
  };
}
