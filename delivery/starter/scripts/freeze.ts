import { readFile, writeFile } from "node:fs/promises";
import { parseCases, sha256 } from "../src/check.ts";

// Freezes the agreed cases: records their hash in acceptance/LOCK.json so the
// verifier fails if anything edits them afterwards. Run at Confirm, by Zane,
// never by the build agent.
//
//   node scripts/freeze.ts "Agreed by Jo Citizen on the call"

const text = await readFile("acceptance/cases.json", "utf8");
const cases = parseCases(text, "acceptance/cases.json");
const previous = await readFile("acceptance/LOCK.json", "utf8").then((t) => JSON.parse(t) as { version: number }, () => null);
const lock = {
  version: (previous?.version ?? 0) + 1,
  sha256: sha256(text),
  cases: cases.length,
  frozenAt: new Date().toISOString(),
  note: process.argv[2] ?? "",
};
await writeFile("acceptance/LOCK.json", `${JSON.stringify(lock, null, 2)}\n`);
console.log(`Scope v${lock.version} frozen: ${lock.cases} cases, ${lock.sha256.slice(0, 12)}`);
