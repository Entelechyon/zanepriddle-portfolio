import { NextResponse } from "next/server";

const FIELDS = {
  name: "Name",
  email: "Email",
  website: "Website",
  sell: "What they sell, and to whom",
  task: "Job costing them the most time or money",
  source: "Where new customers come from",
} as const;

type Field = keyof typeof FIELDS;
const OPTIONAL = new Set<Field>(["website"]);
type TeardownRequest = Record<Field, string> & { updates: boolean };

const MAX_LENGTH = 2000;

function parse(body: unknown): TeardownRequest | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const out = {} as TeardownRequest;
  for (const key of Object.keys(FIELDS) as Field[]) {
    const value = input[key] ?? "";
    if (typeof value !== "string" || value.length > MAX_LENGTH) return null;
    // Website is optional: plenty of good businesses have a poor site or none.
    if (!value.trim() && !OPTIONAL.has(key)) return null;
    out[key] = value.trim();
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) return null;
  // Optional, unticked by default: only an explicit tick counts as consent to the list.
  out.updates = input.updates === "yes";
  return out;
}

async function resend(apiKey: string, payload: Record<string, unknown>) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
}

// Victorian and national public holidays (Business Victoria lists). Update each year.
// The 2027 AFL Grand Final Friday isn't set yet: add it once announced.
const PUBLIC_HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-01-26", "2027-03-08", "2027-03-26", "2027-03-29",
  "2027-06-14", "2027-11-02", "2027-12-27", "2027-12-28",
]);

// The date two working days from now, in Zane's time zone, e.g. "Monday 21 December".
// Skips weekends and public holidays.
function replyByDate(now = new Date()) {
  const tz = "Australia/Melbourne";
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  let added = 0;
  while (added < 2) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6 && !PUBLIC_HOLIDAYS.has(date.toISOString().slice(0, 10))) added++;
  }
  return new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(date);
}

function confirmationText(req: TeardownRequest) {
  const firstName = req.name.split(/\s+/)[0];
  return `Hi ${firstName},

Thanks for sending this through. I've got it, and I read every one myself.

Here's what happens next:

1. By ${replyByDate()} I'll email to say whether I can help, and which week your teardown is in.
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

async function kit(apiKey: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.kit.com/v4${path}`, {
    ...init,
    headers: { "X-Kit-Api-Key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Kit responded ${res.status} on ${path}: ${await res.text()}`);
  return res.json();
}

// Adds someone who ticked the box to Kit, tagged so Zane can see where they came from.
async function addToList(req: TeardownRequest) {
  const apiKey = process.env.KIT_API_KEY;
  const tagName = process.env.KIT_TAG_NAME || "teardown-optin";
  if (!apiKey) {
    console.log(`Mailing list opt-in (no KIT_API_KEY set): ${req.email}`);
    return;
  }
  const { subscriber } = await kit(apiKey, "/subscribers", {
    method: "POST",
    body: JSON.stringify({ email_address: req.email, first_name: req.name.split(/\s+/)[0] }),
  });
  const { tags } = await kit(apiKey, "/tags?per_page=1000");
  let tag = (tags as { id: number; name: string }[]).find((t) => t.name === tagName);
  if (!tag) {
    tag = (await kit(apiKey, "/tags", { method: "POST", body: JSON.stringify({ name: tagName }) })).tag;
  }
  await kit(apiKey, `/tags/${tag!.id}/subscribers/${subscriber.id}`, { method: "POST", body: "{}" });
}

async function sendEmails(req: TeardownRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.TEARDOWN_TO_EMAIL || "zane@zanepriddle.com";
  const from = process.env.TEARDOWN_FROM_EMAIL || "Zane Priddle <zane@zanepriddle.com>";
  const text = (Object.keys(FIELDS) as Field[]).map((k) => `${FIELDS[k]}:\n${req[k] || "(none given)"}`).join("\n\n")
    + `\n\nMailing list:\n${req.updates ? "Yes, ticked the box" : "No"}`;

  if (!apiKey) {
    // No delivery configured yet (e.g. preview deployments). Log so nothing is silently lost.
    console.log("Teardown request (no RESEND_API_KEY set):\n" + text);
    return;
  }

  // 1. Notify Zane. This must succeed, or the request is reported as failed.
  await resend(apiKey, {
    from,
    to: [to],
    reply_to: req.email,
    subject: `Teardown request: ${req.name}${req.website ? ` (${req.website})` : ""}`,
    text,
  });

  // 2. Confirm to the enquirer. A failure here is logged but doesn't fail the request:
  // Zane already has it.
  try {
    await resend(apiKey, {
      from,
      to: [req.email],
      reply_to: to,
      subject: "Got your teardown request",
      text: confirmationText(req),
    });
  } catch (err) {
    console.error("Confirmation email failed", err);
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  // Bots fill the hidden "company" field; pretend success and drop it.
  if (body && typeof body === "object" && (body as Record<string, unknown>).company) {
    return NextResponse.json({ ok: true });
  }

  const req = parse(body);
  if (!req) {
    return NextResponse.json({ error: "Please fill in every required field with a valid email." }, { status: 400 });
  }

  try {
    await sendEmails(req);
  } catch (err) {
    console.error("Teardown delivery failed", err);
    return NextResponse.json({ error: "Your request didn’t go through." }, { status: 502 });
  }

  // A list failure doesn't fail the request: Zane's notification already says they opted in.
  if (req.updates) {
    try {
      await addToList(req);
    } catch (err) {
      console.error("Mailing list opt-in failed", err);
    }
  }
  return NextResponse.json({ ok: true });
}
