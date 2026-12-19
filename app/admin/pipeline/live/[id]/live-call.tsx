"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import type { Draft } from "@/lib/live/scope";
import { AfterCall, type AfterCallState } from "./after-call";
import { confirmAndBuild, loadConfirm, notetaker, pasteNotes, proposal, refreshNow, retention } from "./actions";

type Line = { id: string; speaker: string | null; text: string; source: string };
type Proposal = { id: string; text: string; status: string; scope_version: number | null };
type Build = { id: string; scope_version: number; attempt: number; status: string; summary: string | null; preview_url: string | null; pinned_url: string | null; run_url: string | null };
type State = {
  botState: string; consentAt: string | null;
  recording: { video: boolean; savedAt: string | null; error: string | null; keepUntil: string | null; extended: boolean; keepNote: string | null; marketingOk: string | null }; scopeVersion: number; draft: Draft | null; draftAt: string | null; drafting: boolean; draftError: string | null;
  transcript: Line[]; lineCount: number; proposals: Proposal[]; builds: Build[]; meetingUrl: string | null; repo: string | null; pinnedPreview: string | null;
  afterCall: AfterCallState;
};

const button = "btn btn-ghost btn-sm";
const primary = "btn btn-sm";
const box = "sheet space-y-3 p-4 sm:p-5";
const consentScript = "Before we start: I'd like to record this call. The notetaker writes down what we say so I can build while we talk, and the recording helps me check what we agreed afterwards. I keep the recording and transcript privately and delete them after 30 days, unless you're happy for me to keep them longer. I won't use any of it for marketing without asking you separately. Is that OK with you?";
const day = (d: string) => new Date(d).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short", year: "numeric" });
const statusLabel: Record<string, string> = { proposed: "Proposed", "build-now": "In next build", later: "Later", "not-doing": "Not doing", built: "Built" };
// What the buttons say. "Add to next build" because nothing builds until the next Confirm.
const moveLabel: Record<string, string> = { "build-now": "Add to next build", later: "Later", "not-doing": "Not doing" };
const h2 = "label font-bold";
const tag = "label inline-block rounded-[3px] border-[1.5px] px-2 py-0.5 !text-[0.6875rem] font-bold";

function List({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null;
  return <div><p className="font-semibold">{title}</p><ul className={`list-disc pl-5 ${tone ?? ""}`}>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>;
}

export function LiveCall({ id, client }: { id: string; client: string }) {
  const [state, setState] = useState<State | null>(null);
  const [offline, setOffline] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; message: string } | null>(null);
  const [notes, setNotes] = useState("");
  const [idea, setIdea] = useState("");
  const [confirm, setConfirm] = useState<{ jobSheet: string; cases: string; note: string } | null>(null);
  const [pending, start] = useTransition();

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/admin/pipeline/live/${id}/state`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setState(await res.json());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [load]);

  const run = (work: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => start(async () => {
    const result = await work();
    setMessage(result);
    if (result.ok) after?.();
    await load();
  });

  if (!state) return <main className="p-6">{offline ? "Can't reach the site. Use the manual runbook." : "Loading…"}</main>;
  const d = state.draft;
  const latest = state.builds[0];
  const preview = state.builds.find((b) => b.status === "passed")?.pinned_url ?? null;
  const recording = state.botState === "recording";

  return <main className="mx-auto max-w-7xl space-y-4 p-4 pb-24 [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] bg-ink px-5 py-4 text-paper">
      <div>
        <h1 className="display text-2xl sm:text-3xl">Live call · {client}</h1>
        <p className="mt-2 text-sm text-paper/80"><span className={`${tag} mr-2 ${state.scopeVersion ? "border-orange bg-orange text-ink" : "border-paper/60 text-paper"}`}>{state.scopeVersion ? `Locked for v${state.scopeVersion}` : "Draft · nothing locked"}</span>
          Scope {state.scopeVersion ? `v${state.scopeVersion} frozen` : "not confirmed yet"} · {state.lineCount} transcript lines
          {state.draftAt && <> · draft {new Date(state.draftAt).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", second: "2-digit" })}</>}
          {state.drafting && " · updating…"}{offline && <span className="font-bold text-orange-soft"> · connection lost</span>}</p>
      </div>
      <a className="label text-paper underline underline-offset-4 hover:text-orange-soft" href={`/admin/pipeline#${id}`}>Back to pipeline</a>
    </header>
    {message && <p role="status" className={`sheet border-l-[6px] p-3 font-semibold ${message.ok ? "!border-l-ink" : "!border-l-orange text-orange-text"}`}>{message.message}</p>}
    {state.draftError && <p className="sheet border-l-[6px] !border-l-orange p-3 text-sm">Draft didn&apos;t update: {state.draftError}. It tries again on the next line; you can keep talking.</p>}

    <section className={box}>
      <h2 className={h2}>Notetaker · {recording ? "recording" : state.botState === "none" ? "not in the call" : state.botState === "joined" ? "in the call, not recording" : state.botState}</h2>
      <div className="flex flex-wrap gap-2">
        {["none", "ended", "failed"].includes(state.botState) && <button className={button} disabled={pending || !state.meetingUrl} onClick={() => run(() => notetaker(id, "send"))}>Send notetaker</button>}
        {state.botState === "joined" && <button className={primary} disabled={pending} onClick={() => run(() => notetaker(id, "consent"))}>Consent given: start recording</button>}
        {recording && <button className={button} disabled={pending} onClick={() => run(() => notetaker(id, "pause"))}>Pause</button>}
        {state.botState === "paused" && <button className={button} disabled={pending} onClick={() => run(() => notetaker(id, "resume"))}>Resume</button>}
        {!["none", "ended", "failed"].includes(state.botState) && <button className={button} disabled={pending} onClick={() => run(() => notetaker(id, "end"))}>Remove notetaker</button>}
      </div>
      {!state.meetingUrl && <p className="text-sm">No meeting link yet: add it on the pipeline page, or paste notes below.</p>}
      {state.botState === "joined" && <p className="rounded-[3px] border-l-[6px] border-orange bg-paper p-3 text-sm"><strong>Ask first:</strong> “{consentScript}” Everyone on the call must agree.</p>}
    </section>

    {state.consentAt && <section className={box}>
      <h2 className={h2}>Recording</h2>
      <p className="text-sm">
        {state.recording.video ? <>Video saved{state.recording.savedAt && ` ${day(state.recording.savedAt)}`} · <a className="underline underline-offset-4 hover:text-orange-text" href={`/admin/pipeline/live/${id}/video`} target="_blank" rel="noreferrer">Watch</a></>
          : state.botState === "ended" ? "Saving the video to your storage (checked every 15 minutes)." : "Video is saved to your storage after the call."}
        {state.recording.error && <span className="text-orange-text"> · Last try: {state.recording.error}</span>}
      </p>
      <p className="text-sm">Video and transcript are deleted on <strong>{state.recording.keepUntil ? day(state.recording.keepUntil) : "?"}</strong>
        {state.recording.extended ? ` (client agreed to keep longer${state.recording.keepNote ? `: ${state.recording.keepNote}` : ""})` : " (30 days)"}.
        Marketing use: <strong>{state.recording.marketingOk ? `client agreed ${day(state.recording.marketingOk)}` : "not agreed"}</strong>.</p>
      <div className="flex flex-wrap gap-2">
        {!state.recording.extended ? <button className={button} disabled={pending} onClick={() => run(() => retention(id, "keep-12-months", "Client agreed on the call"))}>Client agreed: keep 12 months</button>
          : <button className={button} disabled={pending} onClick={() => run(() => retention(id, "default", ""))}>Back to 30 days</button>}
        {!state.recording.marketingOk ? <button className={button} disabled={pending} onClick={() => run(() => retention(id, "marketing-ok", "Client agreed to clips for marketing"))}>Client agreed: clips for marketing</button>
          : <button className={button} disabled={pending} onClick={() => run(() => retention(id, "marketing-no", ""))}>Withdraw marketing permission</button>}
      </div>
      <p className="text-xs">Get marketing permission in writing too (a reply to your follow-up email is enough).</p>
    </section>}

    <div className="grid gap-4 lg:grid-cols-2">
      <section className={box}>
        <h2 className={h2}>Transcript (latest)</h2>
        <div className="max-h-96 space-y-1 overflow-y-auto text-sm">
          {state.transcript.length ? state.transcript.map((l) => <p key={l.id}><strong>{l.speaker ?? "Speaker"}:</strong> {l.text}</p>) : <p>Nothing yet.</p>}
        </div>
        <label className="block text-sm font-semibold">Paste or type notes (works without the notetaker)
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} maxLength={20000} className="field !mt-1 font-normal" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={pending || !notes.trim()} onClick={() => run(() => pasteNotes(id, notes), () => setNotes(""))}>Add notes</button>
          <button className={button} disabled={pending} onClick={() => run(() => refreshNow(id))}>Update draft now</button>
        </div>
      </section>

      <section className={box}>
        <h2 className={h2}><span className={`${tag} mr-2 border-ink-mute text-ink-mute`}>Draft</span>Scope so far · nothing builds until you confirm</h2>
        {d ? <div className="space-y-2 text-sm">
          <p><strong>Job:</strong> {d.job || "?"}</p>
          <p><strong>Starts when:</strong> {d.trigger || "?"}</p>
          <p><strong>Done looks like:</strong> {d.doneLooksLike || "?"}</p>
          <List title="Ask next" items={d.questionsToAsk} tone="font-semibold" />
          {d.numbersToConfirm.length > 0 && <div><p className="font-semibold">Numbers to confirm out loud (the transcript drops decimal points)</p>
            <ul className="list-disc pl-5 text-orange-text">{d.numbersToConfirm.map((n) => <li key={n.what + n.heard}>{n.what}: {n.heard}</li>)}</ul></div>}
          <List title="Still missing" items={d.missing} tone="text-orange-text" />
          <List title="Goes to a person" items={d.exceptions} />
          <List title="Must never" items={d.mustNever} />
          <details><summary className="cursor-pointer py-1 font-semibold">{d.cases.length} example cases</summary>
            <ul className="list-disc pl-5">{d.cases.map((c) => <li key={c.id}>“{c.message}” → <strong>{c.outcome}</strong>{c.needsHuman && " (to a person)"}</li>)}</ul>
          </details>
        </div> : <p className="text-sm">The draft appears after the first few lines of transcript or notes.</p>}
      </section>
    </div>

    <section className={box}>
      <h2 className={h2}>{state.scopeVersion ? `Confirm scope v${state.scopeVersion + 1}` : "Confirm & Build"}</h2>
      {!confirm ? <button className={primary} disabled={pending || !d || !state.repo} onClick={() => start(async () => setConfirm({ ...(await loadConfirm(id)), note: "" }))}>
        Review scope before building
      </button> : <div className="space-y-2">
        <p className="text-sm">Read it back to the owner. Edit anything that&apos;s wrong. Confirm freezes it: the build agent can&apos;t change these examples, and later ideas go to proposed changes.</p>
        <label className="block text-sm font-semibold">Job sheet
          <textarea value={confirm.jobSheet} onChange={(e) => setConfirm({ ...confirm, jobSheet: e.target.value })} rows={12} className="field !mt-1 font-mono !text-xs font-normal" />
        </label>
        <label className="block text-sm font-semibold">Agreed examples (the done-test)
          <textarea value={confirm.cases} onChange={(e) => setConfirm({ ...confirm, cases: e.target.value })} rows={12} className="field !mt-1 font-mono !text-xs font-normal" />
        </label>
        <label className="block text-sm font-semibold">Note (optional)
          <input value={confirm.note} onChange={(e) => setConfirm({ ...confirm, note: e.target.value })} maxLength={500} placeholder="Agreed with the owner on the call" className="field !mt-1 font-normal" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={pending} onClick={() => run(() => confirmAndBuild(id, state.scopeVersion, confirm.jobSheet, confirm.cases, confirm.note), () => setConfirm(null))}>Confirm and build</button>
          <button className={button} disabled={pending} onClick={() => setConfirm(null)}>Cancel</button>
        </div>
      </div>}
      {!state.repo && <p className="text-sm text-orange-text">No workspace repo yet: press Make workspace on the pipeline page.</p>}
      {latest && <p className="text-sm"><strong>Latest build:</strong> v{latest.scope_version}, attempt {latest.attempt}, {latest.status}{latest.summary && ` · ${latest.summary}`}
        {latest.run_url && <> · <a className="underline underline-offset-4 hover:text-orange-text" href={latest.run_url} target="_blank" rel="noreferrer">run</a></>}</p>}
      {(preview || state.pinnedPreview) && <p className="text-sm">{preview && <span className={`${tag} mr-2 border-ink bg-ink text-paper`}>Verified preview</span>}<strong>Preview to share on screen:</strong>{" "}
        <a className="underline underline-offset-4 hover:text-orange-text" href={preview ?? state.pinnedPreview!} target="_blank" rel="noreferrer">{preview ?? state.pinnedPreview}</a>
        {preview ? " · the last build that passed every agreed check. It only moves forward when a newer build passes." : " (appears after the first passing build)"}</p>}
    </section>

    {state.scopeVersion > 0 && <section className={box}>
      <h2 className={h2}>Proposed changes</h2>
      <p className="text-sm">New ideas after Confirm. They are not in v{state.scopeVersion}. Add to next build puts one into the next scope version when you confirm it.</p>
      <ul className="divide-y divide-rule">{state.proposals.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
        <span className="grow">{p.text} <span className={`${tag} ml-1 ${p.status === "built" ? "border-ink bg-ink text-paper" : p.status === "build-now" ? "border-orange-text text-orange-text" : "border-ink-mute text-ink-mute"}`}>{statusLabel[p.status] ?? p.status}{p.scope_version ? ` · v${p.scope_version}` : p.status === "built" ? "" : ` · not in v${state.scopeVersion}`}</span></span>
        {p.status !== "built" && (["build-now", "later", "not-doing"] as const).filter((s) => s !== p.status).map((s) =>
          <button key={s} className={button} disabled={pending} onClick={() => run(() => proposal(id, s, p.id))}>{moveLabel[s]}</button>)}
      </li>)}</ul>
      <div className="flex items-center gap-2">
        <input value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={1000} placeholder="Log an idea" aria-label="New proposed change" className="field !mt-0 grow" />
        <button className={button} disabled={pending || !idea.trim()} onClick={() => run(() => proposal(id, "add", idea), () => setIdea(""))}>Add</button>
      </div>
    </section>}

    {(state.consentAt || state.scopeVersion > 0 || state.botState === "ended" || state.afterCall.items.length > 0) &&
      <AfterCall id={id} state={state.afterCall} ended={state.botState === "ended"} pending={pending} run={run} />}
  </main>;
}
