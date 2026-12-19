// The after-call list. Drafted once when the call ends (or when Zane asks),
// then each item waits for his approval. The site sends nothing: approved
// emails open in his own mail app, and the pipeline only moves when he taps it.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db } from "../pipeline/db";
import { plusDays, today } from "../pipeline/dates";
import { closeEntry, paymentDays, showPrototype } from "../pipeline/delivery";
import { paymentEmail } from "../pipeline/delivery-copy";
import { getEntry } from "../pipeline/store";
import { live } from "./config";
import { briefing } from "./docs";
import type { Draft } from "./scope";
import { notify } from "./notify";
import { latestBuilds } from "./builds";
import { getWorkspace, source } from "./workspace";
import { guarantee, items, type Item, type Test1, type WrapupModel } from "./wrapup-core";
import { nameWords, redact } from "./redact";

const WrapupSchema = z.object({
  summary: z.array(z.string()).describe("The meeting in 5 to 10 short bullets: the job, what was agreed, what was built and shown, open questions. For Zane's own notes."),
  agreedEmail: z.object({
    subject: z.string().describe("Short subject line."),
    body: z.string().describe("The email body only: no greeting line, no sign-off, no names. Plain text, short paragraphs and a few bullets."),
  }).describe("To the client: what we agreed today, what happens next this week, and what Zane needs from them."),
  access: z.array(z.string()).describe("Access or information Zane still needs from the client for the paid week (test accounts, sample records, settings). Never ask for passwords by email."),
  tonight: z.array(z.string()).describe("Zane's tasks tonight to finish the agreed scope, each a concrete step."),
  checkIn: z.array(z.string()).describe("Agenda for tomorrow's check-in: 3 to 6 items, starting with the client clicking through it themselves."),
});

const system = `You help Zane, a consultant, wrap up a 90-minute first call with a small-business owner. On the call they agreed one job, froze a scope (the job sheet and example cases), and Zane built a rough working version in shadow mode (nothing sent to real customers). Draft his after-call notes. He reviews and edits everything before anything goes to the client.

Rules:
- Use only what is in the job sheet, the transcript, the notes and the build results. Don't invent facts, prices, dates or promises.
- Business facts only. No names, emails, phone numbers or customer details anywhere.
- The email to the client is plain and warm, Australian English, no hype, no exclamation marks. It confirms the job and the done-test in the client's terms, lists what happens this week and what Zane needs from them. Do not mention payment: that is a separate email.
- Ideas raised after the scope was frozen and not built are "later" items: mention them as logged for later, not as promised.
- Keep every item short. Zane reads this on his phone.`;

type Row = { drafts: WrapupModel | null; approved: Record<string, Approval>; started_at: Date | null; drafted_at: Date | null; error: string | null; test1: Test1 };
type Approval = { at: string; text?: string; subject?: string; body?: string };

async function row(entryId: string): Promise<Row | undefined> {
  return (await db().query<Row>("SELECT drafts, approved, started_at, drafted_at, error, test1 FROM live_wrapups WHERE entry_id=$1", [entryId])).rows[0];
}

/**
 * Drafts the list once (or again when force). One draft at a time per call;
 * a redraft clears the approvals, because the items they approved changed.
 */
export async function draftWrapup(entryId: string, force = false) {
  await db().query("INSERT INTO live_wrapups (entry_id) VALUES ($1) ON CONFLICT (entry_id) DO NOTHING", [entryId]);
  const claimed = await db().query(
    `UPDATE live_wrapups SET started_at=now(), error=NULL, updated_at=now()
     WHERE entry_id=$1 AND (started_at IS NULL OR started_at < now() - interval '3 minutes') AND ($2 OR drafts IS NULL)`,
    [entryId, force]);
  if (!claimed.rowCount) return false;
  try {
    const drafts = await model(await context(entryId));
    // A redraft clears approvals of the text, but keeps a Test 1 answer and a pipeline move: they already happened.
    await db().query(`UPDATE live_wrapups SET drafts=$2, drafted_at=now(), started_at=NULL, updated_at=now(),
      approved = (SELECT COALESCE(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(approved) AS a(k, v) WHERE k IN ('test-1','pipeline'))
      WHERE entry_id=$1`,
      [entryId, JSON.stringify(drafts)]);
    await notify({ title: "After-call list ready", message: "8 items wait for your approval. Nothing goes to the client until you approve it.",
      click: `${live.siteOrigin()}/admin/pipeline/live/${entryId}`, priority: "default" });
    return true;
  } catch (error) {
    await db().query("UPDATE live_wrapups SET started_at=NULL, error=$2, updated_at=now() WHERE entry_id=$1",
      [entryId, String(error instanceof Error ? error.message : error).slice(0, 300)]);
    return false;
  }
}

/**
 * What the model gets: as little as the list needs. No transcript, no speaker
 * names, no contact details: the frozen job sheet, the call's working draft
 * (without the example messages), proposed changes and build results, with
 * emails, phone numbers, street addresses and known names taken out.
 */
export async function context(entryId: string) {
  const ws = await getWorkspace(entryId);
  const [scope, proposals, builds, speakers, entry] = await Promise.all([
    db().query<{ job_sheet: string | null }>("SELECT job_sheet FROM live_scopes WHERE entry_id=$1 ORDER BY version DESC LIMIT 1", [entryId]),
    db().query<{ text: string; status: string }>("SELECT text, status FROM live_proposals WHERE entry_id=$1 ORDER BY created_at", [entryId]),
    latestBuilds(entryId, 10),
    db().query<{ speaker: string | null }>("SELECT DISTINCT speaker FROM live_transcript WHERE entry_id=$1", [entryId]),
    getEntry(entryId),
  ]);
  const call = (await db().query<{ draft: Draft | null; scope_version: number }>("SELECT draft, scope_version FROM live_calls WHERE entry_id=$1", [entryId])).rows[0];
  const names = nameWords([entry?.request.name, ...speakers.rows.map((r) => r.speaker)]);
  const g = guarantee(call?.scope_version ?? 0, builds);
  const d = call?.draft;
  const working = d ? [
    `Job: ${d.job}`, `Starts when: ${d.trigger}`, `Done looks like: ${d.doneLooksLike}`,
    `Must never: ${d.mustNever.join("; ")}`, `Goes to a person: ${d.exceptions.join("; ")}`,
    `Numbers: ${d.numbersToConfirm.map((n) => `${n.what}: ${n.heard}`).join("; ")}`,
    `Still missing: ${d.missing.join("; ")}`, `Open questions: ${d.questionsToAsk.join("; ")}`,
    `Agreed examples: ${d.cases.length}`,
  ].join("\n") : "None";
  const content = `<briefing>\n${briefing(await source(entryId, ws?.call_at ?? null))}\n</briefing>

<job_sheet>\n${scope.rows[0]?.job_sheet ?? "Not confirmed on the call."}\n</job_sheet>

<working_draft>\n${working}\n</working_draft>

<build_results>\n${g.why}\n${builds.map((b) => `v${b.scope_version} attempt ${b.attempt}: ${b.status}${b.summary ? ` (${b.summary})` : ""}`).join("\n") || "No builds"}\n</build_results>

<proposed_changes>\n${proposals.rows.map((p) => `${p.status}: ${p.text}`).join("\n") || "None"}\n</proposed_changes>

Draft the after-call list.`;
  return redact(content, names);
}

async function model(content: string): Promise<WrapupModel> {
  const key = live.anthropicKey();
  if (!key) throw new Error("No Anthropic API key on the site");
  const client = new Anthropic({ apiKey: key, baseURL: live.anthropicApi(), timeout: 120_000, maxRetries: 1 });
  const response = await client.beta.messages.parse({
    model: live.wrapupModel(),
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(WrapupSchema) },
    system,
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new Error("The model declined to draft the list");
  if (!response.parsed_output) throw new Error(`No list returned (${response.stop_reason})`);
  return response.parsed_output;
}

export type WrapupItem = Item & { approvedAt: string | null };

/** The list as the page shows it: drafted items, Zane's edits, and what he approved. */
export async function wrapupState(entryId: string) {
  const r = await row(entryId);
  if (!r?.drafts) return { drafted: r?.drafted_at ? false : undefined, drafting: Boolean(r?.started_at), error: r?.error ?? null, draftedAt: null, items: [] as WrapupItem[] };
  const entry = await getEntry(entryId);
  if (!entry) throw new Error("Unknown entry");
  const call = (await db().query<{ scope_version: number }>("SELECT scope_version FROM live_calls WHERE entry_id=$1", [entryId])).rows[0];
  const [builds, scope, pending] = await Promise.all([
    latestBuilds(entryId, 10),
    db().query<{ job_sheet: string | null }>("SELECT job_sheet FROM live_scopes WHERE entry_id=$1 ORDER BY version DESC LIMIT 1", [entryId]),
    db().query<{ text: string }>("SELECT text FROM live_proposals WHERE entry_id=$1 AND status='build-now' ORDER BY created_at", [entryId]),
  ]);
  const g = guarantee(call?.scope_version ?? 0, builds);
  const list = items({
    model: r.drafts, name: entry.request.name, jobSheet: scope.rows[0]?.job_sheet ?? null, guarantee: g, test1: r.test1, status: entry.status,
    payment: entry.payment_link ? paymentEmail(entry.request.name, entry.payment_link, plusDays(today(), paymentDays)) : null,
    pendingChanges: pending.rows.map((p) => p.text),
  });
  return {
    drafting: Boolean(r.started_at), error: r.error, draftedAt: r.drafted_at, to: entry.request.email,
    items: list.map((item): WrapupItem => {
      const a = r.approved[item.key];
      if (!a) return { ...item, approvedAt: null };
      if (item.kind === "email") return { ...item, subject: a.subject ?? item.subject, body: a.body ?? item.body, approvedAt: a.at };
      if (item.kind === "text") return { ...item, text: a.text ?? item.text, approvedAt: a.at };
      return { ...item, approvedAt: a.at };
    }),
  };
}

export class WrapupError extends Error {}

/** Approve one item, with Zane's edits. Test 1 and the pipeline item change records; nothing leaves the site. */
export async function approveItem(entryId: string, key: string, edits: { text?: string; subject?: string; body?: string; answer?: string }) {
  const state = await wrapupState(entryId);
  const item = state.items.find((i) => i.key === key);
  if (!item) throw new WrapupError("Unknown item.");
  if (item.approvedAt) return "Already approved.";
  if (item.kind === "test") {
    if (edits.answer !== "shown" && edits.answer !== "not-shown") throw new WrapupError("Say whether Test 1 was shown and passed.");
    const set = await db().query("UPDATE live_wrapups SET test1=$2, test1_at=now(), approved = approved || jsonb_build_object('test-1', jsonb_build_object('at', now())), updated_at=now() WHERE entry_id=$1 AND test1 IS NULL",
      [entryId, edits.answer]);
    if (!set.rowCount) throw new WrapupError("Already answered. Reload.");
    return edits.answer === "shown" ? "Recorded: Test 1 shown and passed on the call. The fee is now payable." : "Recorded: Test 1 not shown. The client owes nothing.";
  }
  if (item.kind === "pipeline" && item.action === "none") throw new WrapupError("Answer the first-call test first.");
  if (item.kind === "email" && !item.ready) throw new WrapupError("Save the payment link on the pipeline page first.");
  const approval: Approval = { at: new Date().toISOString() };
  if (item.kind === "text" && typeof edits.text === "string") approval.text = edits.text.slice(0, 50_000);
  if (item.kind === "email") {
    if (typeof edits.subject === "string") approval.subject = edits.subject.slice(0, 300);
    if (typeof edits.body === "string") approval.body = edits.body.slice(0, 50_000);
  }
  if (item.kind === "pipeline") {
    if (item.action === "prototype" && !await showPrototype(entryId)) throw new WrapupError("The pipeline has already moved on. Reload.");
    if (item.action === "close" && !await closeEntry(entryId, "First-call test not met (no charge)", "From the after-call list")) {
      throw new WrapupError("The pipeline has already moved on. Reload.");
    }
  }
  await db().query("UPDATE live_wrapups SET approved = approved || jsonb_build_object($2::text, $3::jsonb), updated_at=now() WHERE entry_id=$1",
    [entryId, key, JSON.stringify(approval)]);
  if (item.kind === "email") return "Approved. Open it in your mail app, check it once more and send it from there.";
  if (item.kind === "pipeline") return item.action === "prototype" ? "Pipeline moved to Prototype shown. The fee is payable." : item.action === "close" ? "Closed: no charge." : "Noted.";
  return "Approved.";
}

/** Undo an approval to edit again. The pipeline item can't be undone here. */
export async function reopenItem(entryId: string, key: string) {
  if (key === "pipeline" || key === "test-1") throw new WrapupError("That answer is final here. Change the pipeline on the pipeline page.");
  await db().query("UPDATE live_wrapups SET approved = approved - $2::text, updated_at=now() WHERE entry_id=$1", [entryId, key]);
}

/** True once the call has ended and no list was ever started: the page's poll starts the draft (once; never again after a purge). */
export async function wrapupDue(entryId: string) {
  const { rows } = await db().query(
    `SELECT 1 FROM live_calls c LEFT JOIN live_wrapups w ON w.entry_id=c.entry_id
     WHERE c.entry_id=$1 AND c.bot_state='ended' AND w.entry_id IS NULL`, [entryId]);
  return rows.length > 0;
}
