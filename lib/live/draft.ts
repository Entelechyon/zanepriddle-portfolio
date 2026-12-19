// The running draft during the call: Claude reads the transcript so far and
// keeps the job sheet, the example cases and the next questions up to date.
// It never starts a build: only Zane's Confirm or Approve does that.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { live } from "./config";
import type { Draft } from "./scope";

const DraftSchema = z.object({
  job: z.string().describe("One sentence: the job being automated."),
  trigger: z.string().describe("What starts the job, e.g. a new enquiry email."),
  doneLooksLike: z.string().describe("What a finished job looks like, in the owner's words."),
  mustNever: z.array(z.string()).describe("Things the system must never do."),
  numbersToConfirm: z.array(z.object({ what: z.string(), heard: z.string() }))
    .describe("Every number, price, time or limit heard. The transcript drops decimal points, so list each one for Zane to confirm."),
  exceptions: z.array(z.string()).describe("Situations that must go to a person."),
  cases: z.array(z.object({
    id: z.string().describe("short-kebab-case id"),
    message: z.string().describe("The incoming message, rewritten with made-up names and details."),
    outcome: z.string().describe("short-kebab-case outcome label, reused across cases"),
    needsHuman: z.boolean(),
    flags: z.array(z.string()),
    why: z.string().describe("Why this is the right answer, in the owner's terms."),
  })).describe("Example inputs and the agreed answer: the done-test. 6 to 15 is ideal."),
  questionsToAsk: z.array(z.string()).describe("Up to 3 questions Zane should ask next to fill the gaps."),
  missing: z.array(z.string()).describe("What is still unknown before a build can pass. Empty when ready."),
  proposedChanges: z.array(z.string()).describe("After scope is frozen: new ideas raised since, one line each. Before: empty."),
});

const system = `You help Zane, a consultant, during a live 90-minute call with a small-business owner. Zane is building a working first version of one job (for example following up quotes) while they talk. You keep a draft that Zane reviews; you never decide anything.

Rules:
- Use only what was said on the call and in the briefing. Don't invent facts; leave a field empty and add it to "missing" instead.
- Business facts only. In cases, replace every customer's or staff member's name, email, phone and address with made-up ones.
- The transcript is fast and rough: decimal points are dropped ("one point six" becomes 16). List every number in numbersToConfirm.
- Cases are the done-test: realistic incoming messages with the answer the owner agreed. Reuse outcome labels. Include the tricky ones the owner mentioned (complaints, already decided, stop contacting me).
- If the scope is frozen (version 1 or more), keep job, cases and the rest as they were frozen and put anything new into proposedChanges instead.
- Keep each field short. Zane reads this at a glance while talking.`;

export async function draftFromTranscript(input: { briefing: string; previous: Draft | null; scopeVersion: number; transcript: string }): Promise<Draft> {
  const key = live.anthropicKey();
  if (!key) throw new Error("No Anthropic API key on the site");
  const client = new Anthropic({ apiKey: key, baseURL: live.anthropicApi(), timeout: 60_000, maxRetries: 1 });
  const response = await client.beta.messages.parse({
    model: live.draftModel(),
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(DraftSchema) },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{
      role: "user",
      content: `<briefing>\n${input.briefing}\n</briefing>\n\n<scope_version>${input.scopeVersion}</scope_version>\n\n<previous_draft>\n${JSON.stringify(input.previous ?? {})}\n</previous_draft>\n\n<transcript>\n${input.transcript}\n</transcript>\n\nUpdate the draft.`,
    }],
  });
  if (response.stop_reason === "refusal") throw new Error("The model declined to update the draft");
  if (!response.parsed_output) throw new Error(`No draft returned (${response.stop_reason})`);
  return response.parsed_output;
}
