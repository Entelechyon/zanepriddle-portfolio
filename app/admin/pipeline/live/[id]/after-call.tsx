"use client";

import { useState } from "react";
import type { WrapupItem } from "@/lib/live/wrapup";
import { CopyButton } from "../../copy-button";
import { afterCall } from "./actions";

export type AfterCallState = { drafted?: boolean; drafting: boolean; error: string | null; draftedAt: string | null; to?: string; items: WrapupItem[] };
type Run = (work: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => void;

const button = "btn btn-ghost btn-sm";
const primary = "btn btn-sm";
const tag = "label inline-block rounded-[3px] border-[1.5px] px-2 py-0.5 !text-[0.6875rem] font-bold";
const mailto = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

function Item({ id, item, to, pending, run }: { id: string; item: WrapupItem; to: string; pending: boolean; run: Run }) {
  const [text, setText] = useState(item.kind === "text" ? item.text : "");
  const [subject, setSubject] = useState(item.kind === "email" ? item.subject : "");
  const [body, setBody] = useState(item.kind === "email" ? item.body : "");
  const done = Boolean(item.approvedAt);
  const forClient = item.kind === "email";

  return <li className={`sheet space-y-2 p-4 ${done ? "" : "border-l-[6px] !border-l-orange"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{item.title}</h3>
      <span className={`${tag} ${done ? "border-ink bg-ink text-paper" : "border-orange-text text-orange-text"}`}>
        {done ? "Approved" : forClient ? "Waiting · not sent" : "Waiting"}</span>
    </div>
    {"note" in item && item.note && <p className="text-sm text-ink-mute">{item.note}</p>}

    {item.kind === "text" && (done || item.key === "job-sheet"
      ? <pre className={`whitespace-pre-wrap text-sm ${item.key === "job-sheet" ? "max-h-72 overflow-y-auto font-mono !text-xs" : "font-sans"}`}>{item.text}</pre>
      : <textarea aria-label={item.title} value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(14, text.split("\n").length + 1)} className="field !mt-0 text-sm" />)}

    {item.kind === "email" && item.ready && <div className="space-y-2 text-sm">
      <p>To: {to}</p>
      {done ? <><p><strong>{item.subject}</strong></p><pre className="whitespace-pre-wrap font-sans">{item.body}</pre></>
        : <>
          <label className="block font-semibold">Subject <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} className="field !mt-1 font-normal" /></label>
          <label className="block font-semibold">Email <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={14} className="field !mt-1 font-normal" /></label>
        </>}
    </div>}

    {item.kind === "pipeline" && <p className="text-sm">{item.text}</p>}
    {item.kind === "test" && <>
      <p className="text-sm">{item.text}</p>
      {item.answer && <p className="text-sm font-semibold">{item.answer === "shown" ? "You said: shown and passed on the call. The fee is payable." : "You said: not shown. No charge."}</p>}
      {!item.answer && <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={pending} onClick={() => {
          if (window.confirm("Confirm you showed the agreed first-call test on the call and it passed in front of the client. This makes the fee payable.")) run(() => afterCall(id, "approve", item.key, { answer: "shown" }));
        }}>Yes: shown and passed on the call</button>
        <button className={button} disabled={pending} onClick={() => run(() => afterCall(id, "approve", item.key, { answer: "not-shown" }))}>No: not shown, no charge</button>
      </div>}
    </>}

    <div className="flex flex-wrap gap-2">
      {!done && item.kind !== "test" && !(item.kind === "email" && !item.ready) && !(item.kind === "pipeline" && item.action === "none") &&
        <button className={primary} disabled={pending} onClick={() => run(() => afterCall(id, "approve", item.key,
          item.kind === "text" ? { text } : item.kind === "email" ? { subject, body } : {}))}>
          {item.kind === "pipeline" ? (item.action === "prototype" ? "Approve: mark prototype shown" : "Approve: close, no charge")
            : item.kind === "email" ? "Approve email" : "Approve"}</button>}
      {done && item.kind === "email" && <>
        <a className={`${button} underline underline-offset-4`} href={mailto(to, item.subject, item.body)}>Open in mail app</a>
        <CopyButton text={`${item.subject}\n\n${item.body}`} className={button} />
      </>}
      {done && item.kind !== "pipeline" && item.kind !== "test" && <button className={button} disabled={pending} onClick={() => run(() => afterCall(id, "reopen", item.key))}>Edit again</button>}
    </div>
  </li>;
}

/** After the call: everything waiting for Zane's approval. The site sends nothing to the client. */
export function AfterCall({ id, state, ended, pending, run }: { id: string; state: AfterCallState; ended: boolean; pending: boolean; run: Run }) {
  const waiting = state.items.filter((i) => !i.approvedAt).length;
  return <section className="sheet space-y-3 p-4 sm:p-5">
    <h2 className="label font-bold">After the call{state.items.length > 0 && ` · ${waiting ? `${waiting} of ${state.items.length} waiting for you` : "all approved"}`}</h2>
    <p className="text-sm">Nothing goes to the client until you approve it, and even then it opens in your own mail app for you to send.</p>
    {state.drafting && <p className="text-sm font-semibold">Drafting the list from the call…</p>}
    {state.error && <p className="text-sm text-orange-text">Couldn&apos;t draft the list: {state.error}. Draft it again, or use the PR 9 templates by hand.</p>}
    {!state.items.length && !state.drafting && state.drafted !== false && <p className="text-sm">{ended ? "The list drafts itself now the notetaker has left." : "It drafts itself when you remove the notetaker. Without a notetaker, draft it yourself once you've finished."}</p>}
    {state.drafted === false && <p className="text-sm">The drafted text was deleted with the call&apos;s transcript. What you approved and your Test 1 answer are still recorded.</p>}
    {state.items.length > 0 && <ol className="space-y-3">{state.items.map((item) =>
      <Item key={`${item.key}-${state.draftedAt}-${item.approvedAt ?? ""}`} id={id} item={item} to={state.to ?? ""} pending={pending} run={run} />)}</ol>}
    {state.drafted !== false && <button className={button} disabled={pending || state.drafting} onClick={() => {
      if (state.items.some((i) => i.approvedAt && i.key !== "pipeline" && i.key !== "test-1") && !window.confirm("Drafting again replaces the list and clears your approvals of the text. Your Test 1 answer stays. Go ahead?")) return;
      run(() => afterCall(id, "draft"));
    }}>{state.items.length ? "Draft the list again" : "Draft the after-call list now"}</button>}
  </section>;
}
