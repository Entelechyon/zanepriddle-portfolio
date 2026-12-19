// The one job this system does. Replace the example with the client's job,
// keeping the shape: decide() works out what should happen and has no side
// effects; act() does it. That split is what makes shadow mode, assisted mode
// and the real-case test set possible.
//
// The example sorts an incoming enquiry and picks the reply to send.

export type JobInput = {
  id: string;
  from: string;
  message: string;
};

export type Decision = {
  kind: "quote" | "booking" | "other";
  reply: "quote-template" | "booking-link" | "pass-to-person";
  /** In assisted mode, only confident decisions are acted on; the rest wait for a person. */
  confident: boolean;
  reason: string;
};

export function decide(input: JobInput): Decision {
  const text = input.message.toLowerCase();
  const price = /\b(quote|price|cost|how much)\b/.test(text);
  const book = /\b(book|booking|available|availability)\b/.test(text);
  if (price && book) return { kind: "quote", reply: "quote-template", confident: false, reason: "Asks about price and booking" };
  if (price) return { kind: "quote", reply: "quote-template", confident: true, reason: "Asks about price" };
  if (book) return { kind: "booking", reply: "booking-link", confident: true, reason: "Asks to book" };
  // Anything the rules can't place goes to a person. Say where in the job sheet.
  return { kind: "other", reply: "pass-to-person", confident: false, reason: "No clear match" };
}

/**
 * Side effects live here. The example sends one record to JOB_DESTINATION_URL:
 * any HTTPS endpoint that accepts JSON, such as a Make or Zapier webhook, a
 * Google Apps Script web app or the client's CRM. During the build, point it at
 * a safe destination (a test sheet or a request bin), never at live customers.
 *
 * The Idempotency-Key header is the input id, so a retried or duplicated
 * trigger can be recognised and dropped by the destination.
 */
export async function act(input: JobInput, decision: Decision): Promise<void> {
  const url = process.env.JOB_DESTINATION_URL;
  if (!url || !/^https:\/\//.test(url) && !/^http:\/\/127\.0\.0\.1[:/]/.test(url)) {
    throw new Error("JOB_DESTINATION_URL is not set to an HTTPS address");
  }
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": input.id },
    body: JSON.stringify({ id: input.id, from: input.from, kind: decision.kind, reply: decision.reply }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Destination refused the record: ${response.status}`);
}
