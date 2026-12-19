# Client system starter

Every first-call build starts here. It gives each client the same bones: one job built from tested components, a demo screen the client can try on the call, agreed examples that the build can't quietly change, an off/shadow/live switch, and the delivery documents.

Fictional examples only. Never put real customer or patient details in this repo.

## What's in it

| Path | What it is |
| --- | --- |
| `src/job.ts` | The client's one job: `decide()` with no side effects. Points at the plumbing example until the build replaces it. |
| `src/components/` | The component library: `classify` (sort messages by rules, say why), `exceptions` (stop, already decided, complaint, legal), `followup` (business-day follow-ups that stop when they should), `approval` (queue anything that needs a person). |
| `examples/` | Three fictional businesses built from the components: `trades` (quote follow-up), `clinic` (front-desk inbox), `hire` (enquiries). 29 agreed cases between them. |
| `acceptance/cases.json` | The agreed examples: input, the answer it must give, and why. The done-test. |
| `acceptance/LOCK.json` | Written by `npm run freeze` when scope is agreed. The verifier fails if the cases change after this. |
| `scripts/verify.ts` | The done-test: runs every case through `decide()`, never `act()`. |
| `src/demo/` | The demo screen: what came in, what it decided, what it would do next, why, and whether a person is needed. Plus "Try one" for the client to type their own. |
| `src/switch.ts`, `api/run.ts` | `JOB_MODE` off / shadow / live, and `POST /api/run` with an `x-job-secret` header. Live mode still never acts on anything that needs a person. |
| `CLAUDE.md`, `.claude/settings.json` | Rules for the build agent: build only to the frozen scope, log ideas instead of building them, never touch the cases or the checks. |
| `docs/` | Job sheet, research briefing, proposed changes, access and readiness, daily check-in, runbook, usage checks. |

## Commands

Needs Node 22.18 or later (it runs TypeScript directly).

```bash
npm install
npm run verify   # types, tests, the client's cases, the examples, and the demo build
npm run cases    # just the done-test
npm run build    # the demo screen, into public/ (open public/index.html)
npm run freeze -- "Agreed by Jo on the call"   # Zane only, at Confirm
```

## How the cases stay honest

The build agent must never be able to mark its own exam. Three layers:

1. `.claude/settings.json` stops the agent's file tools editing `acceptance/`, the verifier, the job sheet, CI and these rules.
2. `npm run freeze` records a hash of the cases in `acceptance/LOCK.json`; `npm run cases` fails if they no longer match.
3. The build runner (stage 2) also checks against its own frozen copy kept outside this repo, because the agent could still change files through the shell. That copy is the one that counts.

## On Vercel

`vercel.json` builds the demo screen as a static page into `public/` (`npm run build`). The demo needs no server and sends nothing. Not yet deployed: the first Vercel run happens in stage 2, including whether `api/run.ts` needs a setting to load the `.ts` imports.

## After every client: harvest

Within a week of handover, copy anything reusable into `src/components/` or `examples/`, with the client's details stripped and a fictional example and cases added. Each client should make the next one faster.
