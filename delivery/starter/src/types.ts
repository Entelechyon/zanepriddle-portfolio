// The shapes every job in this starter shares. Keeping them the same across
// clients is what lets the demo screen, the verifier and the components be
// reused without changes.

/** One thing that comes in: an enquiry, a reply to a quote, a booking request. */
export type JobInput = {
  id: string;
  /** When it arrived, as an ISO date or date-time. Follow-up dates count from here. */
  receivedAt: string;
  from?: string;
  subject?: string;
  message: string;
  /** Anything else the job needs to know: quote sent date, follow-ups already sent, and so on. */
  context?: Record<string, string | number | boolean | null>;
};

/** What the system decided, in words the client can read on the demo screen. */
export type Decision = {
  /** Short machine key, e.g. "quote-request". The acceptance cases check this. */
  outcome: string;
  /** What it is, in plain words: "Price question for a hot water system". */
  summary: string;
  /** What the system would do next: "Send the quote request form". */
  nextAction: string;
  /** Why: the words or rule that decided it. */
  reason: string;
  /** True when a person must look before anything happens. */
  needsHuman: boolean;
  /** YYYY-MM-DD when a follow-up is planned. */
  followUpOn?: string;
  /** Exceptions spotted, e.g. "already-decided", "complaint". */
  flags?: string[];
};

export type Job = {
  /** The client's business, as shown on the demo screen. */
  business: string;
  /** The one job, in a sentence. */
  name: string;
  /** No side effects: no emails, no writes, no network. The demo and the verifier both call this. */
  decide(input: JobInput): Decision;
};

/** One agreed example: the input, the answer it must give, and why. */
export type Case = {
  id: string;
  input: JobInput;
  /** Only the fields listed are checked. `flags` passes when every listed flag is present. */
  expected: Partial<Decision>;
  why: string;
  note?: string;
};
