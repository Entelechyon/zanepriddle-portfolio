import { dateLabel, replyDue } from "./dates";
import { FIELDS, type TeardownRequest } from "./input";

function replyByDate(now: Date) {
  return dateLabel(replyDue(now)).replace(/ 20\d{2}$/, "");
}

function confirmationText(req: TeardownRequest, created: Date) {
  const firstName = req.name.split(/\s+/)[0];
  return `Hi ${firstName},

Thanks for sending this through. I've got it, and I read every one myself.

Here's what happens next:

1. By ${replyByDate(created)} I'll email to say whether I can help, and which week your teardown is in.
2. That week you'll get a five-minute video: the one fix I'd make first, and one question for you.
3. If you want it built, we'll book your first week. If not, keep the video and use it.

If you'd like a sharper teardown, reply to this email with a line or two on any of these. They're optional:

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
  return { subject: "Got your teardown request", text: confirmationText(req, created) };
}

// TODO(Zane): approve these follow-up messages before setting PIPELINE_EMAIL_MODE=live.
// No promises about results, unrelated promotions or implicit newsletter subscriptions.
const signoff = (contact: string) => `\n\nZane Priddle\nBuilt-In Growth\n${contact}\n\nReply “stop” if you don’t want further emails about this request.`;

export function acceptedCopy(week: string, questionnaire: string, contact: string): Copy {
  return {
    subject: "Your Built-In Growth teardown week",
    text: `Thanks for requesting a teardown. I’ve reserved the week starting ${dateLabel(week)} for yours.\n\nIf you can, fill in this short questionnaire so I can focus on the right problem:\n${questionnaire}\n\nPlease don’t include passwords or customer details.` + signoff(contact),
  };
}
export function declinedCopy(contact: string): Copy {
  return {
    subject: "About your Built-In Growth teardown request",
    text: "Thanks for taking the time to send in your request. I don’t think I’m the right person to help with this one, so I won’t put it in the teardown queue. I appreciate you getting in touch." + signoff(contact),
  };
}
export function teardownCopy(video: string, booking: string, contact: string): Copy {
  return {
    subject: "Your Built-In Growth teardown",
    text: `Here’s the teardown you requested:\n${video}\n\nIf you’d like to talk through the next step, you can book a call here:\n${booking}\n\nThere’s no obligation to book.` + signoff(contact),
  };
}
