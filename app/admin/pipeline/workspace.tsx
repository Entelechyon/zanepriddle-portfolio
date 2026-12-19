import { live } from "@/lib/live/config";
import { isoToMelbourne, melbourneLabel } from "@/lib/live/time";
import type { Workspace } from "@/lib/live/workspace";
import type { Entry } from "@/lib/pipeline/store";
import { manageWorkspace } from "./workspace-actions";

const button = "btn btn-ghost btn-sm";
const shows = ["Teardown sent", "Call booked", "Prototype shown", "Paid", "Week done"];

export const workspaceResults: Record<string, string> = {
  "live-off": "Live-call workspaces are switched off (LIVE_CALL_MODE).",
  "bad-call": "Enter the call time, and an https meeting link if you have one.",
  "call-saved": "Call time saved.",
  "workspace-ready": "Workspace ready.",
  "workspace-partial": "Workspace not finished. The failed steps are listed below; fix and press Make workspace again.",
  "workspace-error": "Something went wrong. Nothing was lost; try again or use the manual runbook.",
  "ready-all": "Readiness check: all ready.",
  "ready-some": "Readiness check: some things aren't ready. See the list below.",
};

const stepNames: Record<string, string> = {
  repo: "Client repo from the starter", vercel: "Vercel preview project", secrets: "Build secrets", docs: "Briefing and job sheet draft",
};

function Op({ id, op, label }: { id: string; op: string; label: string }) {
  return <form action={manageWorkspace}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="op" value={op} />
    <button className={button}>{label}</button>
  </form>;
}

/** The live-call workspace: repo, preview, secrets, briefing and the readiness check. */
export function WorkspacePanel({ entry, workspace }: { entry: Entry; workspace?: Workspace }) {
  if (!live.enabled() || !shows.includes(entry.status)) return null;
  const ws = workspace;
  const steps = ws?.steps ?? {};
  return <details open={entry.status === "Call booked"} className="space-y-3 border-t-[1.5px] border-rule pt-3">
    <summary className="cursor-pointer py-1 font-semibold">
      Live-call workspace · {ws?.ready_at ? "ready" : ws?.repo ? "not finished" : "not made yet"}
      {ws?.call_at && <> · call {melbourneLabel(ws.call_at)}</>}
    </summary>
    <form action={manageWorkspace} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={entry.id} />
      <input type="hidden" name="op" value="call" />
      <label className="block text-sm">Call time (Melbourne)
        <input type="datetime-local" name="call_at" required defaultValue={ws?.call_at ? isoToMelbourne(ws.call_at) : ""} className="field !mt-1 block !w-auto" />
      </label>
      <label className="block grow text-sm">Meeting link
        <input type="url" name="meeting_url" maxLength={2000} placeholder="https://…" defaultValue={ws?.meeting_url ?? ""} className="field !mt-1 block" />
      </label>
      <button className={button}>Save call</button>
    </form>
    {Object.keys(steps).length > 0 && <ul className="space-y-1 text-sm">
      {Object.entries(stepNames).filter(([k]) => steps[k]).map(([k, label]) => <li key={k}>
        {steps[k].ok ? "✓" : "✗"} {label}{steps[k].detail && <>: <span className={steps[k].ok ? "" : "text-orange-text"}>{steps[k].detail}</span></>}
      </li>)}
    </ul>}
    {ws?.repo && <p className="text-sm">
      <a className="underline underline-offset-4 hover:text-orange-text" href={`https://github.com/${ws.repo}`} target="_blank" rel="noreferrer">Open repo</a>
      {ws.preview_alias && <> · <a className="underline underline-offset-4 hover:text-orange-text" href={`https://${ws.preview_alias}`} target="_blank" rel="noreferrer">Pinned preview</a></>}
      {" · "}<a className="font-semibold underline underline-offset-4 hover:text-orange-text" href={`/admin/pipeline/live/${entry.id}`}>Open live call page</a>
    </p>}
    {ws?.readiness && <div className="text-sm">
      <p><strong>Readiness check</strong>{ws.readiness_at && <> · {melbourneLabel(ws.readiness_at)}</>}</p>
      <ul>{ws.readiness.map((c) => <li key={c.name} className={c.ok ? "" : "text-orange-text"}>{c.ok ? "✓" : "✗"} {c.name}{!c.ok && `: ${c.detail}`}</li>)}</ul>
    </div>}
    <div className="flex flex-wrap gap-2">
      <Op id={entry.id} op="provision" label={ws?.repo ? "Make workspace again (repairs, safe to repeat)" : "Make workspace"} />
      {ws && <Op id={entry.id} op="readiness" label="Run readiness check" />}
    </div>
  </details>;
}
