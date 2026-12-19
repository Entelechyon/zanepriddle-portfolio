import { act, decide, type Decision, type JobInput } from "./job.ts";

// The switch in the runbook. The client can change it without calling anyone
// by setting JOB_MODE in their Vercel project and redeploying.
//   off       do nothing; the person does the job by hand
//   shadow    work out the answer and log it, but don't act (the day-4 shadow run)
//   assisted  act on confident answers; log the rest for a person to approve
//   live      work out the answer and act on it
export const modes = ["off", "shadow", "assisted", "live"] as const;
export type Mode = typeof modes[number];

export function mode(value = process.env.JOB_MODE): Mode {
  // Anything unexpected falls back to shadow: never act by accident.
  return (modes as readonly string[]).includes(value ?? "") ? value as Mode : "shadow";
}

export type Outcome =
  | { mode: "off" }
  | { mode: Exclude<Mode, "off">; decision: Decision; acted: boolean; needsPerson: boolean };

export async function handle(
  input: JobInput,
  current: Mode = mode(),
  doIt: typeof act = act,
): Promise<Outcome> {
  if (current === "off") return { mode: "off" };
  const decision = decide(input);
  const willAct = current === "live" || (current === "assisted" && decision.confident);
  const needsPerson = !willAct && current !== "shadow";
  console.log(JSON.stringify({ at: new Date().toISOString(), mode: current, id: input.id, decision, needsPerson }));
  if (willAct) await doIt(input, decision);
  return { mode: current, decision, acted: willAct, needsPerson };
}
