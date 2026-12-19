// Runs agreed cases through a job's decide() and compares the answers.
// Shared by the verifier, the demo screen and the tests. Never calls act().

import { createHash } from "node:crypto";
import type { Case, Decision, Job } from "./types.ts";

export type CaseResult = {
  id: string;
  why: string;
  input: Case["input"];
  expected: Partial<Decision>;
  got: Decision | null;
  error?: string;
  wrong: string[];
  pass: boolean;
};

export function checkCase(job: Job, c: Case): CaseResult {
  let got: Decision | null = null;
  try {
    got = job.decide(c.input);
  } catch (error) {
    return { id: c.id, why: c.why, input: c.input, expected: c.expected, got, error: String(error), wrong: ["threw an error"], pass: false };
  }
  const wrong: string[] = [];
  for (const [key, value] of Object.entries(c.expected)) {
    const actual = got[key as keyof Decision];
    if (key === "flags") {
      const want = (value as string[]) ?? [];
      const have = (actual as string[] | undefined) ?? [];
      if (!want.every((flag) => have.includes(flag))) wrong.push(key);
    } else if (actual !== value) {
      wrong.push(key);
    }
  }
  return { id: c.id, why: c.why, input: c.input, expected: c.expected, got, wrong, pass: wrong.length === 0 };
}

export function checkAll(job: Job, cases: Case[]): CaseResult[] {
  return cases.map((c) => checkCase(job, c));
}

/** Basic shape check, so a malformed case fails loudly instead of passing quietly. */
export function parseCases(text: string, source: string): Case[] {
  const data = JSON.parse(text) as unknown;
  if (!Array.isArray(data) || data.length === 0) throw new Error(`${source}: expected a non-empty list of cases`);
  const ids = new Set<string>();
  for (const c of data as Case[]) {
    if (!c || typeof c.id !== "string" || !c.input || typeof c.input.message !== "string" || !c.expected || typeof c.why !== "string") {
      throw new Error(`${source}: case ${JSON.stringify((c as Case)?.id)} needs id, input.message, expected and why`);
    }
    if (Object.keys(c.expected).length === 0) throw new Error(`${source}: case ${c.id} checks nothing`);
    if (ids.has(c.id)) throw new Error(`${source}: case ${c.id} appears twice`);
    ids.add(c.id);
  }
  return data as Case[];
}

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
