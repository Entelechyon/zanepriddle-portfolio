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

async function sendEmail(req: TeardownRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.TEARDOWN_TO_EMAIL || "zane@zanepriddle.com";
  const from = process.env.TEARDOWN_FROM_EMAIL || "Teardown requests <onboarding@resend.dev>";
  const text = (Object.keys(FIELDS) as Field[]).map((k) => `${FIELDS[k]}:\n${req[k]}`).join("\n\n");

  if (!apiKey) {
    // No delivery configured yet (e.g. preview deployments). Log so nothing is silently lost.
    console.log("Teardown request (no RESEND_API_KEY set):\n" + text);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: req.email,
      subject: `Teardown request: ${req.name} (${req.website})`,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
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
    await sendEmail(req);
  } catch (err) {
    console.error("Teardown delivery failed", err);
    return NextResponse.json({ error: "Your request didn’t go through." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
