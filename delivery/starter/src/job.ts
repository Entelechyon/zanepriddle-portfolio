// The one job this system does. Replace the example with the client's job,
// keeping the shape: decide() works out what should happen and has no side
// effects; act() does it. That split is what makes shadow mode and the
// real-case test set possible.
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
  reason: string;
};

export function decide(input: JobInput): Decision {
  const text = input.message.toLowerCase();
  if (/\b(quote|price|cost|how much)\b/.test(text)) {
    return { kind: "quote", reply: "quote-template", reason: "Asks about price" };
  }
  if (/\b(book|booking|available|availability)\b/.test(text)) {
    return { kind: "booking", reply: "booking-link", reason: "Asks to book" };
  }
  // Anything the rules can't place goes to a person. Say where in the job sheet.
  return { kind: "other", reply: "pass-to-person", reason: "No clear match" };
}

/** Side effects live here: send the email, write the row, update the CRM. */
export async function act(input: JobInput, decision: Decision): Promise<void> {
  void input;
  void decision;
  throw new Error("act() is not written yet. Build it on the first call, against a test record.");
}
