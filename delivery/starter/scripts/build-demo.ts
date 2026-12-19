import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { checkAll, parseCases } from "../src/check.ts";
import { job } from "../src/job.ts";
import { mode } from "../src/switch.ts";

// Builds the demo screen into public/: a static page plus the client's job
// bundled for the browser. Static on purpose: nothing to break on the call,
// nothing it can send. Vercel runs this as the build command.

const cases = parseCases(await readFile("acceptance/cases.json", "utf8"), "acceptance/cases.json");
const lock = await readFile("acceptance/LOCK.json", "utf8").then((t) => JSON.parse(t) as { version: number; frozenAt: string }, () => null);
const data = {
  mode: mode(),
  scope: lock ? `Scope v${lock.version}, agreed ${lock.frozenAt.slice(0, 10)}` : null,
  builtAt: new Date().toISOString(),
  results: checkAll(job, cases),
};

await mkdir("public", { recursive: true });
await build({ entryPoints: ["src/demo/app.ts"], bundle: true, minify: true, format: "iife", target: "es2020", outfile: "public/app.js", logLevel: "warning" });

const css = await readFile("src/demo/style.css", "utf8");
// JSON inside a script tag: escape "<" so no message can close the tag.
const json = JSON.stringify(data).replace(/</g, "\\u003c");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Demo</title>
<style>${css}</style>
</head>
<body>
<main id="app"></main>
<script id="data" type="application/json">${json}</script>
<script src="app.js"></script>
</body>
</html>
`;
await writeFile("public/index.html", html);
const passed = data.results.filter((r) => r.pass).length;
console.log(`Demo built: ${passed} of ${data.results.length} cases pass, mode ${data.mode}. Open public/index.html.`);
