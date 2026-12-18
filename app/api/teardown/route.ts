import { NextResponse } from "next/server";

const FIELDS = {
  name: "Name",
  email: "Email",
  website: "Website",
  sell: "What they sell, and to whom",
  task: "Task that eats the most hours",
  source: "Where new customers come from",
} as const;

type Field = keyof typeof FIELDS;
type TeardownRequest = Record<Field, string>;

const MAX_LENGTH = 2000;

function parse(body: unknown): TeardownRequest | null {
  if (!body || typeof body !== "object") return null;
  const input = body as Record<string, unknown>;
  const out = {} as TeardownRequest;
  for (const key of Object.keys(FIELDS) as Field[]) {
    const value = input[key];
    if (typeof value !== "string" || !value.trim() || value.length > MAX_LENGTH) return null;
    out[key] = value.trim();
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) return null;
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

function confirmationText(req: TeardownRequest) {
  const firstName = req.name.split(/\s+/)[0];
  return `Hi ${firstName},

Thanks for sending your teardown request. I've got it, and here's what happens next:

1. I read every request. Within 2 working days, I'll email to say whether I can help and which week your teardown is in.
2. That week, you'll get a five-minute video: the one fix I'd make first, and one question for you.
3. If you want it built, reply and we'll book your first week. If not, keep the video and use it.

This is a one-off reply to your request. You haven't been added to any mailing list.

If anything changes in the meantime, just reply to this email.

Zane Priddle
zanepriddle.com`;
}

async function sendEmails(req: TeardownRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.TEARDOWN_TO_EMAIL || "zane@zanepriddle.com";
  const from = process.env.TEARDOWN_FROM_EMAIL || "Teardown requests <onboarding@resend.dev>";
  const text = (Object.keys(FIELDS) as Field[]).map((k) => `${FIELDS[k]}:\n${req[k]}`).join("\n\n");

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
    subject: `Teardown request: ${req.name} (${req.website})`,
    text,
  });

  // 2. Confirm to the enquirer. Resend's shared test sender can only mail the account
  // owner, so this waits until TEARDOWN_FROM_EMAIL is on the verified zanepriddle.com domain.
  // A failure here is logged but doesn't fail the request: Zane already has it.
  if (from.includes("resend.dev")) {
    console.log("Confirmation email skipped: TEARDOWN_FROM_EMAIL is not on a verified domain.");
    return;
  }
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
    return NextResponse.json({ error: "Please fill in every field with a valid email." }, { status: 400 });
  }

  try {
    await sendEmails(req);
  } catch (err) {
    console.error("Teardown delivery failed", err);
    return NextResponse.json({ error: "Your request didn’t go through." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
