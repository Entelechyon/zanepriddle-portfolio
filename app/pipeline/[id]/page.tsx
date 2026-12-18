import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { canAccess } from "@/lib/pipeline/auth";
import { getOpportunity, listEvents, pipelineEnabled, TEARDOWNS_PER_WEEK } from "@/lib/pipeline/db";
import { CLOSE_REASONS, STAGES, stage } from "@/lib/pipeline/stages";
import { addDays, isoDate, longDate, melbourneToday } from "@/lib/workdays";
import { accept, askForInfo, decline, rerunTriage, sendTeardown, updateEntry } from "../actions";
import { button, card, input, label, quietButton } from "../ui";

export const dynamic = "force-dynamic";

const FIT_TONE = {
  strong: "bg-[#dfe9d8] text-[#2f5122]",
  possible: "bg-[#f3e6c8] text-[#6b4a00]",
  weak: "bg-[#f2d9d1] text-[#8e3c28]",
} as const;

function Hidden({ id, t }: { id: string; t?: string }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      {t && <input type="hidden" name="t" value={t} />}
    </>
  );
}

export default async function EntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; msg?: string }>;
}) {
  const { id } = await params;
  const { t, msg } = await searchParams;
  if (!pipelineEnabled()) notFound();
  if (!(await canAccess(id, t))) redirect("/pipeline/login");
  const o = await getOpportunity(id);
  if (!o) notFound();
  const events = await listEvents(id);
  const today = isoDate(melbourneToday());
  const overdue = o.stage !== "closed" && (!o.due_on || o.due_on < today);
  const canDecide = ["new", "awaiting_review", "accepted"].includes(o.stage);
  const site = /^https?:\/\//i.test(o.website) ? o.website : `https://${o.website}`;

  return (
    <div className="space-y-6">
      {o.stage === "new" && <meta httpEquiv="refresh" content="8" />}
      <Link href="/pipeline" className="text-sm text-[#6b665c] hover:text-[#a7482f]">← All entries</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{o.name}</h1>
          <p className="text-[#3d3932]">
            <a href={site} target="_blank" rel="noreferrer" className="underline underline-offset-4">{o.website}</a>
            {" · "}
            <a href={`mailto:${o.email}`} className="underline underline-offset-4">{o.email}</a>
          </p>
        </div>
        <div className="text-right">
          <p className="font-medium">{stage(o.stage).label}</p>
          {o.stage === "closed" ? (
            <p className="text-sm text-[#6b665c]">{o.closed_reason}</p>
          ) : (
            <p className={`text-sm ${overdue ? "font-semibold text-[#a7482f]" : "text-[#3d3932]"}`}>
              Next: {o.next_action} · {o.due_on ? `due ${o.due_on}` : "no due date"}
            </p>
          )}
          {o.teardown_week && <p className="text-sm text-[#6b665c]">Teardown week of {longDate(o.teardown_week)}</p>}
        </div>
      </div>

      {msg && <p className="rounded-lg border border-[#a7482f]/40 bg-[#fbf8f2] px-4 py-3">{msg}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="font-semibold">Their request</h2>
          <dl className="mt-3 space-y-3 text-[0.95rem]">
            <div><dt className="text-sm text-[#6b665c]">What they sell, and to whom</dt><dd>{o.sell}</dd></div>
            <div><dt className="text-sm text-[#6b665c]">Task that eats the most hours</dt><dd>{o.task}</dd></div>
            <div><dt className="text-sm text-[#6b665c]">Where new customers come from</dt><dd>{o.source}</dd></div>
            <div><dt className="text-sm text-[#6b665c]">Mailing list</dt><dd>{o.updates ? "Opted in" : "No"}</dd></div>
          </dl>
        </section>

        <section className={card}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Claude&apos;s triage</h2>
            {o.triage && <span className={`rounded-full px-3 py-0.5 text-sm font-medium ${FIT_TONE[o.triage.fit]}`}>{o.triage.fit} fit</span>}
          </div>
          {o.triage ? (
            <div className="mt-3 space-y-3 text-[0.95rem]">
              <p>{o.triage.summary}</p>
              <p><span className="text-sm text-[#6b665c]">Why: </span>{o.triage.fit_reason}</p>
              <p><span className="text-sm text-[#6b665c]">First fix: </span>{o.triage.first_fix}</p>
              {o.triage.red_flags.length > 0 && (
                <div>
                  <p className="text-sm text-[#6b665c]">Careful</p>
                  <ul className="list-disc pl-5">{o.triage.red_flags.map((f) => <li key={f}>{f}</li>)}</ul>
                </div>
              )}
              <p className="text-xs text-[#6b665c]">A draft to read, not a decision.</p>
            </div>
          ) : o.stage === "new" ? (
            <p className="mt-3 text-[#6b665c]">Running now. This page refreshes on its own.</p>
          ) : (
            <p className="mt-3 text-[#6b665c]">{o.triage_error ? `No triage: ${o.triage_error}` : "No triage for this entry."}</p>
          )}
          {o.stage !== "new" && (
            <form action={rerunTriage} className="mt-4">
              <Hidden id={o.id} t={t} />
              <button className="text-sm underline underline-offset-4 hover:text-[#a7482f]">Run the triage again</button>
            </form>
          )}
        </section>
      </div>

      {canDecide && (
        <section className={`${card} space-y-6`}>
          <h2 className="font-semibold">Decide</h2>
          <form action={accept} className="space-y-3">
            <Hidden id={o.id} t={t} />
            <label className={label}>
              Accept: emails them their teardown week (next free week, {TEARDOWNS_PER_WEEK} a week). Optional line to add:
              <input name="note" className={input} placeholder="e.g. Your quoting process is a great place to start." />
            </label>
            <button className={button}>Accept and queue the teardown</button>
          </form>

          <form action={askForInfo} className="space-y-3 border-t border-[#25231f]/10 pt-5">
            <Hidden id={o.id} t={t} />
            <label className={label}>
              Or ask for missing info first. These questions go in the email:
              <textarea
                name="questions"
                rows={4}
                className={input}
                defaultValue={(o.triage?.missing_info ?? []).map((q) => `- ${q}`).join("\n")}
              />
            </label>
            <button className={quietButton}>Send the questions</button>
          </form>

          <form action={decline} className="space-y-3 border-t border-[#25231f]/10 pt-5">
            <Hidden id={o.id} t={t} />
            <label className={label}>
              Or decline. Optional line to add to the email:
              <input name="note" className={input} placeholder="e.g. A bookkeeper who works with trades would suit you better." />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="send" value="yes" defaultChecked className="accent-[#a7482f]" />
              Send them a short, kind decline email
            </label>
            <button className={quietButton}>Not a fit</button>
          </form>
        </section>
      )}

      {o.stage === "teardown_queued" && (
        <section className={card}>
          <h2 className="font-semibold">Send the teardown</h2>
          <form action={sendTeardown} className="mt-3 space-y-3">
            <Hidden id={o.id} t={t} />
            <label className={label}>
              Video link (Cap or Loom)
              <input name="video_url" type="url" required className={input} placeholder="https://" />
            </label>
            <label className={label}>
              Optional line to add
              <input name="note" className={input} />
            </label>
            <button className={button}>Send it with the booking link</button>
          </form>
        </section>
      )}

      <section className={card}>
        <h2 className="font-semibold">Move it along</h2>
        <form action={updateEntry} className="mt-3 grid gap-4 sm:grid-cols-2">
          <Hidden id={o.id} t={t} />
          <label className={label}>
            Stage
            <select name="stage" defaultValue={o.stage} className={input}>
              {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
          <label className={label}>
            If closing, why
            <select name="closed_reason" defaultValue={o.closed_reason ?? ""} className={input}>
              <option value="">Pick a reason</option>
              {CLOSE_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className={label}>
            Next action
            <input name="next_action" defaultValue={o.next_action} className={input} />
          </label>
          <label className={label}>
            Due
            <input name="due_on" type="date" defaultValue={o.due_on ?? isoDate(addDays(melbourneToday(), 1))} className={input} />
          </label>
          <label className={`${label} sm:col-span-2`}>
            Note for the history (optional)
            <input name="note" className={input} placeholder="e.g. Call booked for Tuesday 10am" />
          </label>
          <div className="sm:col-span-2">
            <button className={quietButton}>Save</button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="font-semibold">History</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {events.map((e) => (
            <li key={e.id}>
              <span className="text-[#6b665c]">
                {new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", dateStyle: "medium", timeStyle: "short" }).format(e.at)}
              </span>{" "}
              <span className="font-medium">{e.kind}</span>
              {e.detail && <span>: {e.detail}</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
