// The after-call list: pure pieces, tested without a database or a model.
// Nothing here sends anything. Emails become drafts Zane opens in his own mail
// app, and only after he approves them.

export type WrapupModel = {
  summary: string[];
  agreedEmail: { subject: string; body: string };
  access: string[];
  tonight: string[];
  checkIn: string[];
};

export type Guarantee = { met: boolean; why: string };

export type Build = { scope_version: number; status: string; summary: string | null; pinned_url: string | null; preview_url: string | null };

/**
 * What the build record shows: whether any build passed every agreed example,
 * and which scope version. Evidence for Zane's Test 1 answer, never a
 * substitute for it.
 */
export function guarantee(scopeVersion: number, builds: Build[]): Guarantee {
  if (scopeVersion < 1) return { met: false, why: "Scope was never confirmed, so nothing was built." };
  const passed = builds.find((b) => b.status === "passed");
  if (!passed) return { met: false, why: "No build passed every agreed example." };
  const note = passed.summary ? ` (${passed.summary})` : "";
  if (passed.scope_version === scopeVersion) return { met: true, why: `Scope v${passed.scope_version} passed every agreed example${note}.` };
  return { met: true, why: `Scope v${passed.scope_version} passed every agreed example${note}. v${scopeVersion} hasn't passed yet.` };
}

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";
export const signoff = "\n\nZane Priddle\nBuilt-In Growth\nzanepriddle.com";

/** The model writes the middle only: the greeting and sign-off are added here, so no name goes to the model. */
export function wrapEmail(name: string, body: string) {
  const lines = body.trim().split("\n");
  // Drop a greeting or sign-off the model added anyway ("Hi there," / "Cheers," and what follows).
  if (lines.length && /^(hi|hello|hey|dear)\b.{0,40},\s*$/i.test(lines[0])) lines.shift();
  const end = lines.findIndex((l) => /^(thanks|thank you|cheers|regards|kind regards|best|best regards|talk soon)[,!.]?\s*$/i.test(l.trim()));
  const middle = (end >= 0 ? lines.slice(0, end) : lines).join("\n").trim();
  return `Hi ${first(name)},\n\n${middle}${signoff}`;
}

export type Test1 = "shown" | "not-shown" | null;

export type Item =
  | { key: string; title: string; kind: "text"; text: string; note?: string; client: boolean }
  | { key: string; title: string; kind: "email"; subject: string; body: string; note?: string; ready: boolean }
  | { key: string; title: string; kind: "test"; text: string; answer: Test1 }
  | { key: string; title: string; kind: "pipeline"; action: "prototype" | "close" | "none"; text: string };

const bullets = (items: string[]) => items.map((i) => `- ${i.trim()}`).filter((i) => i !== "- ").join("\n");

/**
 * The after-call list, in the design's order, with Zane's Test 1 answer in
 * front of the payment email. A passing build is evidence only: the fee is
 * payable when Zane says he showed the agreed first-call test on the call.
 */
export function items(input: {
  model: WrapupModel;
  name: string;
  jobSheet: string | null;
  guarantee: Guarantee;
  test1: Test1;
  status: string;
  payment: { subject: string; body: string } | null;
  pendingChanges: string[];
}): Item[] {
  const { model, guarantee: g, test1 } = input;
  const tonight = [...model.tonight, ...input.pendingChanges.map((c) => `Approved change still to build: ${c}`)];
  const list: Item[] = [
    { key: "job-sheet", title: "Final job sheet", kind: "text", client: false,
      text: input.jobSheet ?? "No scope was confirmed on this call.",
      note: input.jobSheet ? "As frozen in the client repo (docs/JOB_SHEET.md). It can't be edited here: changes go through proposed changes and the next Confirm." : undefined },
    { key: "summary", title: "Meeting summary", kind: "text", client: false, text: bullets(model.summary) || "(nothing drafted)" },
    { key: "agreed-email", title: "“What we agreed” email", kind: "email", ready: true,
      subject: model.agreedEmail.subject.trim() || "What we agreed today", body: wrapEmail(input.name, model.agreedEmail.body) },
    { key: "test-1", title: "First-call test (Test 1)", kind: "test", answer: test1,
      text: `Did you show the client the agreed first-call test on the call, and did it pass in front of them? Build record: ${g.why}` },
  ];
  if (test1 === "shown") {
    list.push(input.payment
      ? { key: "payment-email", title: "Payment email", kind: "email", ready: true, ...input.payment, note: "You confirmed Test 1 was shown and passed on the call." }
      : { key: "payment-email", title: "Payment email", kind: "email", ready: false, subject: "Your first week: payment link",
        body: "", note: "You confirmed Test 1. Save the Stripe payment link on the pipeline page; the email appears here with it." });
  } else {
    list.push({ key: "payment-email", title: "Payment email", kind: "text", client: false,
      text: test1 === "not-shown" ? "No payment email: Test 1 wasn't shown and passed on the call, so the client owes nothing."
        : "No payment email yet: answer the first-call test above first. A passing build on its own doesn't make the fee payable." });
  }
  list.push(
    { key: "access", title: "Outstanding access", kind: "text", client: false, text: bullets(model.access) || "- Nothing outstanding" },
    { key: "tonight", title: "Tonight’s tasks", kind: "text", client: false, text: bullets(tonight) || "- Nothing drafted" },
    { key: "check-in", title: "Tomorrow’s check-in agenda", kind: "text", client: false, text: bullets(model.checkIn) || "- Nothing drafted" },
    pipelineItem(input.status, test1),
  );
  return list;
}

function pipelineItem(status: string, test1: Test1): Item {
  const item = { key: "pipeline", title: "Pipeline update", kind: "pipeline" as const };
  if (status !== "Call booked") return { ...item, action: "none", text: `Already moved on: ${status}.` };
  if (test1 === "shown") return { ...item, action: "prototype", text: "Move to Prototype shown: the fee is payable and the 5-day week starts today." };
  if (test1 === "not-shown") return { ...item, action: "close", text: "Close as “First-call test not met (no charge)”." };
  return { ...item, action: "none", text: "Answer the first-call test above first." };
}
