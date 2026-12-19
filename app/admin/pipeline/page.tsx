import type { Metadata } from "next";
import { isAdmin } from "@/lib/pipeline/security";
import { dateLabel, today } from "@/lib/pipeline/dates";
import { listEntries, listMail, statuses, type Entry, type MailRow } from "@/lib/pipeline/store";
import { logout, manageEntry, recordDecision } from "./actions";
import { Login } from "./login";
import { DeliveryControls, deliveryResults } from "./delivery";
import { WorkspacePanel, workspaceResults } from "./workspace";
import { HandSend } from "./hand-send";
import { followupReady } from "@/lib/pipeline/mail";
import { listWorkspaces, type Workspace } from "@/lib/live/workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Client pipeline | Built-In Growth", robots: { index: false, follow: false } };
const button = "btn btn-ghost btn-sm";
const slug = (status: string) => status.toLowerCase().replace(/\s+/g, "-");
const results: Record<string, string> = {
  invalid: "This action or link is invalid.",
  "bad-link": "Paste a valid HTTPS video link.",
  "bad-offer": "Fill in the one fix first. For the week, fill in both lines or leave both empty.",
  setup: "Nothing was sent: automatic email is off.",
  "accepted-by-hand": "Accepted, and the review week is reserved. No email went out because automatic email is off: send the acceptance email yourself from the orange box on this request (it's now under Accepted), then press “I've sent it”.",
  "declined-by-hand": "Marked as not a fit (now under Declined). No email went out because automatic email is off: send the reply yourself from the orange box on this request if you want to, then press “I've sent it”.",
  "review-by-hand": "Review saved. No email went out because automatic email is off: send it yourself from the orange box on this request, then press “I've sent it” to move it to Teardown sent.",
  "hand-sent": "Marked as sent by you.",
  unchanged: "Nothing changed. This entry may have moved already or still need its acceptance email.",
  error: "The action could not be saved. Check the pipeline before trying again.",
  "decision-sent": "Decision saved and email accepted by Resend.",
  "decision-pending": "Decision saved. Email is pending; check its delivery row.",
  queued: "Teardown queued.",
  booked: "Call marked booked.",
  stopped: "Contact stopped for this request. Already sent mail cannot be recalled.",
  "video-sent": "Teardown sent.",
  "video-pending": "Video saved. Email pending; check its delivery row.",
  "mail-sent": "Email accepted by Resend.",
  "mail-pending": "Email still pending. Check the delivery row before retrying.",
};

const sections = [
  ["What I found: ", "What I found"],
  ["Offer: ", "Their offer"],
  ["Sales journey (inferred from outside): ", "Sales journey (inferred from outside)"],
  ["Sources: ", "Sources"],
] as const;

/** The AI research note is saved as one text. Split it back into its parts so it can be scanned. */
function readResearch(fit: string) {
  const parts = fit.split("\n\n");
  const found: { title: string; body: string }[] = [];
  const verdict: string[] = [];
  for (const part of parts) {
    const hit = sections.find(([prefix]) => part.startsWith(prefix));
    if (hit) found.push({ title: hit[1], body: part.slice(hit[0].length) });
    else verdict.push(part);
  }
  return { verdict: verdict.join("\n\n"), found };
}

function Research({ entry }: { entry: Entry }) {
  const { verdict, found } = readResearch(entry.triage_fit ?? "");
  return <section className="space-y-3 rounded-[3px] border-[1.5px] border-rule bg-paper p-4">
    <p className="label font-bold text-ink-mute">AI draft · you decide</p>
    <div className="grid gap-4 md:grid-cols-2">
      <div><p className="label font-bold">Fit</p><p className="mt-1 whitespace-pre-line">{verdict}</p></div>
      <div className="border-l-[6px] border-orange pl-3"><p className="label font-bold">First fix</p><p className="mt-1 font-semibold">{entry.triage_first_fix}</p></div>
    </div>
    {!!entry.triage_improvements?.length && <div><p className="label font-bold">Three other improvements</p><ul className="mt-1 list-disc pl-6">
      {entry.triage_improvements.map((i) => <li key={i}>{i}</li>)}</ul></div>}
    {entry.triage_one_week && <div><p className="label font-bold">One week could build</p><p className="mt-1">By Friday, {entry.triage_one_week}</p></div>}
    {entry.triage_suggested_week && <p className="text-sm text-ink-mute"><strong>AI suggested week (not reserved):</strong> {dateLabel(entry.triage_suggested_week)}</p>}
    {found.length > 0 && <div className="divide-y divide-rule border-y border-rule">
      {found.map(({ title, body }) => <details key={title}>
        <summary className="cursor-pointer py-2 font-semibold">{title}</summary>
        {title === "Sources"
          ? <ul className="space-y-1 pb-3 text-sm">{body.split(" ").filter((u) => u.startsWith("https://")).map((u) =>
            <li key={u}><a className="underline underline-offset-4 hover:text-orange-text" href={u} target="_blank" rel="noreferrer">{u}</a></li>)}</ul>
          : <ul className="space-y-2 pb-3 text-sm">{body.split(/\s+(?=\d\)\s)/).map((line) => <li key={line}>{line}</li>)}</ul>}
      </details>)}
    </div>}
  </section>;
}

function Card({ entry, mail, overdue, workspace }: { entry: Entry; mail: MailRow[]; overdue: boolean; workspace?: Workspace }) {
  const req = entry.request;
  const acceptedMail = mail.some((m) => m.kind === "accepted" && m.sent_at);
  return <article id={entry.id} className="sheet space-y-3 p-5 [overflow-wrap:anywhere]">
    <div>
      <h3 className="display text-2xl">{req.name}{req.website ? ` · ${req.website}` : ""}</h3>
      <p className="mt-1 text-sm text-ink-mute">{req.email} · {entry.status} · Received {dateLabel(today(entry.created_at))}</p>
    </div>
    <p><strong>Next:</strong> {entry.next_action}{entry.due_date && <> · <span className={overdue ? "font-bold text-orange-text" : ""}>
      {overdue ? "Overdue: " : "Due: "}{dateLabel(entry.due_date)}</span></>}</p>
    {entry.teardown_week && <p><strong>Teardown week:</strong> {dateLabel(entry.teardown_week)}</p>}
    {entry.contact_stopped_at && <p className="font-semibold text-orange-text">No further contact on this request</p>}
    {entry.triage_state === "ready" && <Research entry={entry} />}
    <details open={entry.status === "New" && entry.triage_state !== "ready"} className="space-y-2">
      <summary className="cursor-pointer py-1 font-semibold">What they sent</summary>
      <p><strong>Offer and customer:</strong> {req.sell}</p>
      <p><strong>Time drain:</strong> {req.task}</p>
      <p><strong>Customer source:</strong> {req.source}</p>
      <p><strong>Kit opt-in:</strong> {req.updates ? "Yes" : "No"}</p>
      {entry.triage_state !== "ready" && <p><strong>AI triage:</strong> {entry.triage_state}</p>}
    </details>
    {entry.questionnaire && <details className="space-y-2">
      <summary className="cursor-pointer py-1 font-semibold">Questionnaire responses</summary>
      <p><strong>Why now:</strong> {entry.questionnaire.whyNow || "Not supplied"}</p>
      <p><strong>Already tried:</strong> {entry.questionnaire.tried || "Not supplied"}</p>
      <p><strong>What they’d do with the time:</strong> {entry.questionnaire.freedTime || "Not supplied"}</p>
      <p><strong>Recording:</strong> {entry.questionnaire.recording || "Not supplied"}</p>
    </details>}
    {!entry.contact_stopped_at && entry.status === "New" && <div className="flex flex-wrap gap-2">
      {(["accept", "decline"] as const).map((decision) => <form key={decision} action={recordDecision}>
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="decision" value={decision} />
        <button className={decision === "accept" ? "btn btn-sm" : button}>{decision === "accept" ? "Accept and reserve week" : "Not a fit"}</button>
      </form>)}
    </div>}
    {!entry.contact_stopped_at && entry.status === "Accepted" && acceptedMail && <form action={manageEntry}>
      <input type="hidden" name="id" value={entry.id} />
      <input type="hidden" name="op" value="queue" />
      <button className={button}>Queue without questionnaire</button>
    </form>}
    {!entry.contact_stopped_at && entry.status === "Teardown queued" && !entry.video_url && acceptedMail &&
      <form action={manageEntry} className="space-y-2">
        <input type="hidden" name="id" value={entry.id} />
        <label className="block">Video URL <input type="url" required maxLength={2000} name="video"
          placeholder="https://…" className="field !mt-1" /></label>
        <fieldset className="space-y-2 rounded border-[1.5px] border-rule p-3">
          <legend className="px-1 text-sm font-semibold">What the video covers, written into the email (pre-filled from the AI draft; edit to match what you said)</legend>
          <label className="block">The one fix I&apos;d make first, and why <textarea name="fix" required maxLength={600} rows={2} className="field !mt-1"
            defaultValue={entry.triage_first_fix ?? ""}
            placeholder="Give every quote a follow-up date the moment it's sent, because about a third of them go quiet with no one chasing" /></label>
          {[0, 1, 2].map((n) => <label key={n} className="block">Other improvement {n + 2} <input name={`improvement${n + 1}`} maxLength={600}
            className="field !mt-1" defaultValue={entry.triage_improvements?.[n] ?? ""}
            placeholder={["Draft personalised replies for you to approve", "Follow up unanswered quotes automatically", "One dashboard of open opportunities"][n]} /></label>)}
          <p className="text-sm">What we could build in one week (leave both empty if it doesn&apos;t need a paid build):</p>
          <label className="block">By Friday, you&apos;d have… <textarea name="friday" maxLength={600} rows={2} className="field !mt-1"
            defaultValue={entry.triage_one_week ?? ""}
            placeholder="one list of open quotes, each with a follow-up date and a draft reply ready to approve" /></label>
          <label className="block">On our first call, we&apos;ll… <textarea name="proof" maxLength={600} rows={2} className="field !mt-1"
            placeholder="put three of your past quotes through a working version together" /></label>
        </fieldset>
        <input type="hidden" name="op" value="send" />
        <button className={button}>Email the review</button>
      </form>}
    {entry.video_url && <p><strong>Saved video:</strong> {entry.video_url}</p>}
    {entry.review_friday && <p><strong>First week offered:</strong> by Friday, {entry.review_friday}</p>}
    {entry.status === "Teardown sent" && <form action={manageEntry}>
      <input type="hidden" name="id" value={entry.id} />
      <input type="hidden" name="op" value="booked" />
      <button className={button}>Mark call booked</button>
    </form>}
    <WorkspacePanel entry={entry} workspace={workspace} />
    <HandSend entry={entry} mail={mail} />
    <DeliveryControls entry={entry} />
    <details open={mail.some((m) => !m.sent_at)} className="space-y-2">
      <summary className="cursor-pointer py-1 font-semibold">Email delivery</summary>
      {mail.map((m) => <div key={m.kind} className="flex flex-wrap items-center gap-2 text-sm">
        <span>{m.kind}: {m.sent_at ? (m.provider_id === "sent by hand" ? "Sent by you" : "Accepted by Resend") : m.last_error || "Not sent"}</span>
        {!m.sent_at && !m.last_error?.startsWith("Retry window closed") && (!entry.contact_stopped_at || m.kind === "alert") &&
          (followupReady("decline") || !["accepted", "declined", "teardown"].includes(m.kind)) &&
          <form action={manageEntry} className="inline">
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="kind" value={m.kind} />
            <input type="hidden" name="op" value="retry" />
            <button className={button}>Retry {m.kind}</button>
          </form>}
      </div>)}
    </details>
    {!entry.contact_stopped_at && <details>
      <summary className="cursor-pointer py-1 text-sm text-ink-mute">Contact controls</summary>
      <form action={manageEntry} className="mt-2">
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="op" value="stop" />
        <button className={button}>Stop further emails about this request</button>
      </form>
    </details>}
  </article>;
}

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ login?: string; result?: string }> }) {
  const search = await searchParams;
  if (!await isAdmin()) return <main className="mx-auto min-h-screen max-w-3xl p-6 pt-16">
    <p className="label text-orange-text">Admin</p>
    <h1 className="display mt-3 text-4xl">Built-In Growth pipeline</h1>
    <Login failed={search.login === "failed"} />
  </main>;
  let entries: Entry[], mail: Awaited<ReturnType<typeof listMail>>, workspaces: Workspace[];
  try {
    [entries, mail, workspaces] = await Promise.all([listEntries(), listMail(), listWorkspaces()]);
  } catch {
    return <main className="mx-auto max-w-3xl p-6 pt-16"><h1 className="display text-4xl">Built-In Growth pipeline</h1><p className="mt-4">Database unavailable. Check configuration and migration.</p></main>;
  }
  const date = today();
  const late = (e: Entry) => !!e.due_date && e.due_date < date;
  const delivery = new Map<string, MailRow[]>();
  for (const row of mail) delivery.set(row.entry_id, [...(delivery.get(row.entry_id) ?? []), row]);
  const spaces = new Map(workspaces.map((w) => [w.entry_id, w]));
  const card = (entry: Entry) => <Card key={entry.id} entry={entry} overdue={late(entry)} mail={delivery.get(entry.id) ?? []} workspace={spaces.get(entry.id)} />;
  const overdueCount = entries.filter(late).length;
  const messages = { ...results, ...deliveryResults, ...workspaceResults };
  const result = typeof search.result === "string" && Object.hasOwn(messages, search.result) ? messages[search.result] : null;
  return <main className="mx-auto max-w-5xl space-y-10 p-4 pb-24 sm:p-6">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-ink pb-5">
      <div><h1 className="display text-3xl sm:text-4xl">Built-In Growth pipeline</h1><p className="label mt-2 text-ink-mute">Teardown requests · Melbourne time</p></div>
      <form action={logout}><button className={button}>Sign out</button></form>
    </header>
    <nav aria-label="Stages" className="flex flex-wrap gap-2">
      {overdueCount > 0 && <a href="#overdue" className="label rounded-[3px] border-[1.5px] border-orange-text px-3 py-2 font-bold text-orange-text">Overdue {overdueCount}</a>}
      {statuses.map((status) => {
        const count = entries.filter((e) => e.status === status).length;
        return count
          ? <a key={status} href={`#${slug(status)}`} className="label rounded-[3px] border-[1.5px] border-ink bg-sheet px-3 py-2 font-bold hover:bg-ink hover:text-paper">{status} {count}</a>
          : <span key={status} className="label rounded-[3px] border-[1.5px] border-rule px-3 py-2 text-ink-mute">{status} 0</span>;
      })}
    </nav>
    {result && <p role="status" className="sheet border-l-[6px] !border-l-orange p-3 font-semibold">{result}</p>}
    {overdueCount > 0 && <section id="overdue" className="grid scroll-mt-6 gap-3">
      <h2 className="label font-bold text-orange-text">Overdue · {overdueCount}</h2>{entries.filter(late).map(card)}
    </section>}
    {statuses.filter((status) => entries.some((e) => e.status === status)).map((status) => {
      const group = entries.filter((e) => e.status === status && !late(e));
      const count = entries.filter((e) => e.status === status).length;
      return <section key={status} id={slug(status)} className="grid scroll-mt-6 gap-3">
        <h2 className="label flex items-baseline gap-2 border-b border-rule pb-2 font-bold">{status} <span className="text-ink-mute">({count})</span></h2>
        {group.length ? group.map(card) : <p className="text-sm text-ink-mute">All shown under Overdue.</p>}
      </section>;
    })}
  </main>;
}
