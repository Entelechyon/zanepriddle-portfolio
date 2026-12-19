import { randomUUID } from "node:crypto";
import { after, NextResponse } from "next/server";
import { parseRequest, uuid } from "@/lib/pipeline/input";
import { deliver, productionMail, testMail } from "@/lib/pipeline/mail";
import { addToList } from "@/lib/pipeline/kit";
import { saveIntake } from "@/lib/pipeline/store";
import { draftTriage } from "@/lib/pipeline/triage";

// Triage research runs in after() and shares this limit (300 s is the Hobby maximum).
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  // Keep the existing honeypot.
  if (body && typeof body === "object" && body.company) return NextResponse.json({ ok: true });
  const req = parseRequest(body);
  if (!req) return NextResponse.json({ error: "Please fill in every required field with a valid email." }, { status: 400 });
  if (testMail() && !req.email.toLowerCase().endsWith(".test"))
    return NextResponse.json({ error: "Use a fictional .test email address in this test environment." }, { status: 400 });
  if (!testMail() && !productionMail())
    return NextResponse.json({ error: "Teardown intake is not enabled in this environment." }, { status: 503 });

  const id = typeof body.requestId === "string" && uuid.test(body.requestId) ? body.requestId : randomUUID();
  try {
    const stored = await saveIntake(id, req);
    if (stored === "conflict") {
      return NextResponse.json({ error: "These details changed after a previous attempt. Please submit again." }, { status: 409 });
    }
    if (stored === "created") after(async () => {
      try { await draftTriage(id); } catch { console.error("Triage could not save its result"); }
    });

    try {
      const alerted = await deliver(id, "alert");
      if (alerted) await deliver(id, "confirmation");
    } catch {
      console.error("Teardown saved; intake email delivery could not be confirmed");
    }
    if (req.updates && productionMail()) {
      // Preserve Kit’s explicit opt-in and tag. Failure must not lose the request.
      try { await addToList(req); } catch { console.error("Mailing list opt-in failed"); }
    }
    // Intake was durably saved even if Resend was unavailable. The admin page
    // exposes pending mail and can retry it without creating another request.
    return NextResponse.json({ ok: true });
  } catch {
    console.error("Teardown intake could not finish");
    return NextResponse.json({ error: "Your request didn’t go through." }, { status: 503 });
  }
}
