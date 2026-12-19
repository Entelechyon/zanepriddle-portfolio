// The client-facing demo screen. Runs in the browser: the client's job is
// bundled in, so "Try one" decides on the spot with no server and nothing sent.
// Every piece of text goes in through textContent, never as HTML.

import { job } from "../job.ts";
import type { CaseResult } from "../check.ts";
import type { Decision, JobInput } from "../types.ts";

type Data = { mode: string; scope: string | null; builtAt: string; results: CaseResult[] };

const data = JSON.parse(document.getElementById("data")!.textContent!) as Data;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function incoming(input: JobInput): string {
  if (input.message.trim()) return input.message;
  const parts = Object.entries(input.context ?? {}).map(([key, value]) => `${key.replace(/([A-Z])/g, " $1").toLowerCase()}: ${value}`);
  return parts.length ? `(No new message) ${parts.join(" · ")}` : "(No message)";
}

function card(input: JobInput, decision: Decision | null, check?: CaseResult): HTMLElement {
  const box = el("article", `card${decision?.needsHuman ? " human" : ""}${check && !check.pass ? " fail" : ""}`);
  const top = el("div", "row");
  top.append(el("span", "label", "Came in"));
  if (check) top.append(el("span", check.pass ? "tick" : "cross", check.pass ? "Agreed answer" : "Not the agreed answer"));
  box.append(top, el("p", "message", incoming(input)));
  if (!decision) {
    box.append(el("p", "error", check?.error ?? "No decision"));
    return box;
  }
  box.append(el("p", "summary", decision.summary));
  const list = el("dl");
  const line = (term: string, value: string) => list.append(el("dt", "", term), el("dd", "", value));
  line("Next", decision.nextAction);
  if (decision.followUpOn) line("Follow-up on", decision.followUpOn);
  line("Why", decision.reason);
  line("A person needed?", decision.needsHuman ? "Yes, it waits for someone" : "No, handled automatically");
  if (check) line("Agreed because", check.why);
  if (check && !check.pass) line("Agreed answer", JSON.stringify(check.expected));
  box.append(list);
  if (decision.flags?.length) {
    const chips = el("div", "chips");
    for (const flag of decision.flags) chips.append(el("span", "chip", flag.replace(/-/g, " ")));
    box.append(chips);
  }
  return box;
}

const root = document.getElementById("app")!;
const passed = data.results.filter((r) => r.pass).length;

const header = el("header");
header.append(el("p", "eyebrow", job.business), el("h1", "", job.name));
const status = el("div", "status");
status.append(
  el("span", data.mode === "live" ? "pill live" : "pill safe", data.mode === "live" ? "Live" : "Shadow mode: no customer messages sent"),
  el("span", passed === data.results.length ? "pill good" : "pill bad", `${passed} of ${data.results.length} agreed examples pass`),
);
if (data.scope) status.append(el("span", "pill", data.scope));
header.append(status);

const tryBox = el("section", "try");
tryBox.append(el("h2", "", "Try one"));
const area = el("textarea");
area.rows = 3;
area.placeholder = "Type or paste a message the way a customer would send it";
const go = el("button", "", "See what it would do");
const tryOut = el("div");
go.addEventListener("click", () => {
  const input: JobInput = { id: "try", receivedAt: new Date().toISOString(), message: area.value };
  tryOut.replaceChildren();
  try {
    tryOut.append(card(input, job.decide(input)));
  } catch (error) {
    tryOut.append(el("p", "error", String(error)));
  }
});
tryBox.append(area, go, tryOut);

const human = data.results.filter((r) => r.got?.needsHuman || !r.got);
const auto = data.results.filter((r) => r.got && !r.got.needsHuman);
const section = (title: string, note: string, results: CaseResult[]) => {
  const s = el("section");
  s.append(el("h2", "", `${title} (${results.length})`), el("p", "note", note));
  for (const r of results) s.append(card(r.input, r.got, r));
  return s;
};

root.append(
  header,
  tryBox,
  section("Waiting for a person", "Nothing happens to these until someone looks.", human),
  section("Handled automatically", "What it would do on its own. In shadow mode it only records this.", auto),
  el("footer", "", `Built ${new Date(data.builtAt).toLocaleString()} · example data only`),
);
