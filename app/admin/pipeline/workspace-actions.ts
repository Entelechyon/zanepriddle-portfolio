"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { isAdmin } from "@/lib/pipeline/security";
import { httpsUrl, uuid } from "@/lib/pipeline/input";
import { live } from "@/lib/live/config";
import { melbourneToIso } from "@/lib/live/time";
import { provision, readiness, setCall } from "@/lib/live/workspace";

const path = "/admin/pipeline";
function done(message: string, id?: string): never {
  redirect(`${path}?result=${encodeURIComponent(message)}${id ? "#" + id : ""}`);
}

export async function manageWorkspace(form: FormData) {
  if (!await isAdmin()) redirect(path);
  const id = form.get("id");
  if (typeof id !== "string" || !uuid.test(id)) done("invalid");
  if (!live.enabled()) done("live-off", id);
  const op = form.get("op");
  let result = "error";
  try {
    if (op === "call") {
      const when = melbourneToIso(String(form.get("call_at") ?? ""));
      const raw = form.get("meeting_url");
      const link = raw ? httpsUrl(raw) : null;
      if (!when || (raw && !link)) done("bad-call", id);
      await setCall(id, when, link || null);
      result = "call-saved";
    } else if (op === "provision") {
      const ws = await provision(id);
      result = ws.ready_at ? "workspace-ready" : "workspace-partial";
    } else if (op === "readiness") {
      const checks = await readiness(id);
      result = checks.every((c) => c.ok) ? "ready-all" : "ready-some";
    } else {
      done("invalid", id);
    }
  } catch (error) {
    unstable_rethrow(error); // let done() redirects through
    console.error("workspace", error);
    result = "workspace-error";
  }
  done(result, id);
}
