import { job } from "./job.ts";
import type { Decision, JobInput } from "./types.ts";

// The switch in the runbook. The client can turn the system off without
// calling anyone by setting JOB_MODE=off in their Vercel project.
//   off     do nothing; the person does the job by hand
//   shadow  work out the answer and log it, but don't act (the default)
//   live    work out the answer and act on it
export type Mode = "off" | "shadow" | "live";

export function mode(value = process.env.JOB_MODE): Mode {
  // Anything unexpected falls back to shadow: never act by accident.
  return value === "off" || value === "live" ? value : "shadow";
}

export type Outcome =
  | { mode: "off" }
  | { mode: "shadow" | "live"; decision: Decision; acted: boolean };

/** Side effects live here: send the email, write the row, update the CRM. */
export type Act = (input: JobInput, decision: Decision) => Promise<void>;

export const notWritten: Act = async () => {
  throw new Error("act() is not written yet. Build it in the paid week, against a test record.");
};

export async function handle(input: JobInput, current: Mode = mode(), act: Act = notWritten): Promise<Outcome> {
  if (current === "off") return { mode: "off" };
  const decision = job.decide(input);
  console.log(JSON.stringify({ at: new Date().toISOString(), mode: current, id: input.id, decision }));
  if (current === "shadow") return { mode: current, decision, acted: false };
  // Anything that needs a person waits for one, even in live mode.
  if (decision.needsHuman) return { mode: current, decision, acted: false };
  await act(input, decision);
  return { mode: current, decision, acted: true };
}
