import { readFile } from "node:fs/promises";
import { decide, type Decision, type JobInput } from "../src/job.ts";

// Runs every real past case through decide() and compares it with the agreed
// answer. This is the done-test from the job sheet. Rerun it after every change,
// including AI model upgrades. It never calls act(), so it's safe to run anywhere.

type Case = { id: string; input: JobInput; expected: Partial<Decision>; why: string };

const cases = JSON.parse(await readFile(new URL("../cases/cases.json", import.meta.url), "utf8")) as Case[];
let failed = 0;
for (const c of cases) {
  const got = decide(c.input);
  const wrong = Object.entries(c.expected).filter(([key, value]) => got[key as keyof Decision] !== value);
  if (wrong.length) failed++;
  console.log(`${wrong.length ? "FAIL" : "pass"}  ${c.id}  ${c.why}`
    + (wrong.length ? `\n      expected ${JSON.stringify(c.expected)}, got ${JSON.stringify(got)}` : ""));
}
console.log(`\n${cases.length - failed} of ${cases.length} cases pass.`);
if (failed) process.exitCode = 1;
