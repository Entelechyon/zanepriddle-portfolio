import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = new URL("..", import.meta.url).pathname;

async function copy() {
  const dir = await mkdtemp(join(tmpdir(), "starter-"));
  for (const part of ["src", "examples", "scripts", "acceptance", "package.json"]) {
    await cp(join(root, part), join(dir, part), { recursive: true });
  }
  return dir;
}

async function verify(dir: string) {
  return run(process.execPath, ["scripts/verify.ts"], { cwd: dir }).then(
    (r) => ({ code: 0, out: r.stdout }),
    (e: { code: number; stdout: string }) => ({ code: e.code, out: e.stdout }),
  );
}

test("frozen cases: verify passes, then fails once the cases are edited", async () => {
  const dir = await copy();
  try {
    await rm(join(dir, "acceptance/LOCK.json"), { force: true });
    await run(process.execPath, ["scripts/freeze.ts", "test"], { cwd: dir });
    assert.equal((await verify(dir)).code, 0);

    const file = join(dir, "acceptance/cases.json");
    const cases = JSON.parse(await readFile(file, "utf8"));
    cases.pop(); // an agent quietly dropping the case it can't pass
    await writeFile(file, JSON.stringify(cases, null, 2));
    const after = await verify(dir);
    assert.equal(after.code, 1);
    assert.match(after.out, /changed after scope v1 was frozen/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a wrong answer fails the done-test", async () => {
  const dir = await copy();
  try {
    await rm(join(dir, "acceptance/LOCK.json"), { force: true });
    const file = join(dir, "acceptance/cases.json");
    const cases = JSON.parse(await readFile(file, "utf8"));
    cases[0].expected.outcome = "booking";
    await writeFile(file, JSON.stringify(cases, null, 2));
    const result = await verify(dir);
    assert.equal(result.code, 1);
    assert.match(result.out, /FAIL {2}price-question/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
