import { act, decide, type Decision, type JobInput } from "./job.ts";

// The switch in the runbook. The client can turn the system off without
// calling anyone by setting JOB_MODE=off in their Vercel project.
//   off     do nothing; the person does the job by hand
//   shadow  work out the answer and log it, but don't act (the Thursday shadow run)
//   live    work out the answer and act on it
export type Mode = "off" | "shadow" | "live";

export function mode(value = process.env.JOB_MODE): Mode {
  // Anything unexpected falls back to shadow: never act by accident.
  return value === "off" || value === "live" ? value : "shadow";
}

export type Outcome =
  | { mode: "off" }
  | { mode: "shadow" | "live"; decision: Decision; acted: boolean };

export async function handle(
  input: JobInput,
  current: Mode = mode(),
  doIt: typeof act = act,
): Promise<Outcome> {
  if (current === "off") return { mode: "off" };
  const decision = decide(input);
  console.log(JSON.stringify({ at: new Date().toISOString(), mode: current, id: input.id, decision }));
  if (current === "shadow") return { mode: current, decision, acted: false };
  await doIt(input, decision);
  return { mode: current, decision, acted: true };
}
