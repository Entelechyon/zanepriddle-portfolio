import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkAll, parseCases, sha256, type CaseResult } from "../src/check.ts";
import type { Job } from "../src/types.ts";

// The done-test. Runs every agreed case through decide() and compares it with
// the agreed answer. It never calls act(), so it's safe to run anywhere.
//
//   node scripts/verify.ts                         the client's job against acceptance/cases.json
//   node scripts/verify.ts examples/trades ...     each example's job.ts against its cases.json
//   --cases <file>   check against this copy of the cases (the frozen copy, at build time)
//   --json <file>    also write the results as JSON (the demo screen reads them)
//
// If acceptance/LOCK.json exists, the cases must still match the hash taken
// when scope was frozen. A build that edits them fails here.

type Target = { name: string; jobFile: string; casesFile: string; lockFile?: string };

const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const value = args[at + 1];
  args.splice(at, 2);
  return value;
};
const casesOverride = flag("--cases");
const jsonOut = flag("--json");

const targets: Target[] = args.length
  ? args.map((dir) => ({ name: dir, jobFile: resolve(dir, "job.ts"), casesFile: resolve(dir, "cases.json") }))
  : [{ name: "client job", jobFile: resolve("src/job.ts"), casesFile: resolve(casesOverride ?? "acceptance/cases.json"), lockFile: resolve("acceptance/LOCK.json") }];

let failedTotal = 0;
const report: { name: string; results: CaseResult[] }[] = [];

for (const target of targets) {
  const text = await readFile(target.casesFile, "utf8");
  if (target.lockFile) {
    const lock = await readFile(target.lockFile, "utf8").then((t) => JSON.parse(t) as { sha256: string; version: number }, () => null);
    if (lock && lock.sha256 !== sha256(text)) {
      console.log(`FAIL  the acceptance cases changed after scope v${lock.version} was frozen. Put them back, or freeze a new version with Zane's approval.`);
      process.exitCode = 1;
      continue;
    }
  }
  const cases = parseCases(text, target.casesFile);
  const { job } = (await import(pathToFileURL(target.jobFile).href)) as { job: Job };
  const results = checkAll(job, cases);
  report.push({ name: target.name, results });

  console.log(`\n${job.business}: ${job.name}`);
  for (const r of results) {
    console.log(`${r.pass ? "pass" : "FAIL"}  ${r.id}  ${r.why}`
      + (r.pass ? "" : `\n      expected ${JSON.stringify(r.expected)}, got ${r.error ?? JSON.stringify(r.got)}`));
  }
  const failed = results.filter((r) => !r.pass).length;
  failedTotal += failed;
  console.log(`${results.length - failed} of ${results.length} cases pass.`);
}

if (jsonOut) await writeFile(jsonOut, JSON.stringify(report, null, 2));
if (failedTotal) process.exitCode = 1;
