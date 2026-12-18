import type { Opportunity } from "./db";
import { addDays, longDate } from "../workdays";

// Emails the pipeline sends to enquirers. Every one is plain text from Zane, replies go to him.
// Set PIPELINE_TEST_RECIPIENT to send all of them to a test inbox instead of the enquirer.

const SIGN_OFF = `Zane Priddle
zanepriddle.com`;

function firstName(o: Opportunity) {
  return o.name.split(/\s+/)[0];
}

function withNote(note: string | undefined) {
  return note?.trim() ? `${note.trim()}\n\n` : "";
}

export function acceptedEmail(o: Opportunity, week: string, note?: string) {
  const friday = addDays(new Date(`${week}T00:00:00Z`), 4);
  return {
    subject: "Your teardown is booked in",
    text: `Hi ${firstName(o)},

Good news: I can help. Your teardown is in the week of ${longDate(week)}, and you'll have the video by ${longDate(friday)}.

${withNote(note)}It'll be about five minutes: the one fix I'd make first, and one question for you. If anything changes before then, just reply to this email.

${SIGN_OFF}`,
  };
}

export function missingInfoEmail(o: Opportunity, questions: string, note?: string) {
  return {
    subject: "A couple of questions before your teardown",
    text: `Hi ${firstName(o)},

Thanks for your request. I can help, and a couple of answers will make your teardown a lot more useful:

${questions.trim()}

${withNote(note)}A line or two on each is plenty. Once I have them, I'll confirm which week your teardown is in.

${SIGN_OFF}`,
  };
}

export function declineEmail(o: Opportunity, note?: string) {
  return {
    subject: "About your teardown request",
    text: `Hi ${firstName(o)},

Thanks for sending your request through, and for the detail you put into it.

I don't think I'm the right person for this one, so I won't take up your time with a teardown.

${withNote(note)}All the best with it.

${SIGN_OFF}`,
  };
}

export function teardownEmail(o: Opportunity, videoUrl: string, note?: string) {
  const booking = process.env.CAL_BOOKING_URL;
  return {
    subject: "Your teardown video",
    text: `Hi ${firstName(o)},

Here's your teardown: ${videoUrl}

${withNote(note)}${
      booking
        ? `If you want it built, book your first call here: ${booking}\nOn that call I build a rough working version with you. If I can't, you don't pay.`
        : "If you want it built, reply to this email and we'll book your first call. On that call I build a rough working version with you. If I can't, you don't pay."
    }

If not, keep the video and use it.

${SIGN_OFF}`,
  };
}

/** Sends to the enquirer (or the test inbox). Returns a line for the entry's history. */
export async function sendToEnquirer(o: Opportunity, email: { subject: string; text: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.TEARDOWN_FROM_EMAIL || "Zane Priddle <zane@zanepriddle.com>";
  const replyTo = process.env.TEARDOWN_TO_EMAIL || "zane@zanepriddle.com";
  const testInbox = process.env.PIPELINE_TEST_RECIPIENT;
  const to = testInbox || o.email;
  const subject = testInbox ? `[Test for ${o.email}] ${email.subject}` : email.subject;

  if (!apiKey) {
    console.log(`Pipeline email (no RESEND_API_KEY set) to ${to}: ${subject}\n\n${email.text}`);
    return `"${email.subject}" written, not sent (no RESEND_API_KEY)`;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], reply_to: replyTo, subject, text: email.text }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  return `"${email.subject}" sent to ${to}`;
}
