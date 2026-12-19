# Client system starter

Copy this folder for each new client. It gives every build the same bones: one job, an off/shadow/assisted/live switch, a real-case test set, a webhook to trigger it, an end-to-end test against a safe destination, and the delivery documents.

## New client in ten minutes

1. Create a private GitHub repo **in the client's account** (or in yours, transferred at handover) and copy this folder's contents into it.
2. Fill in `client.json`: the client, the job, decision-maker, owner, dates, the check-in booking link and the pipeline entry link.
3. Fill in `docs/JOB_SHEET.md` before the first call and send page 1 for the client to agree. Both tests go in it.
4. Work through `docs/ACCESS.md`: the client gives examples, invites, a decision-maker and check-in times; you do the rest.
5. Put their 3 to 5 examples in `cases/cases.json`.
6. Create a Vercel project **in the client's Vercel account**, linked to the repo. Set `JOB_MODE=shadow`, a long random `JOB_WEBHOOK_SECRET` and a safe `JOB_DESTINATION_URL` (see `.env.example`). Open `/api/run` in a browser: it should say `{"ok":true,"mode":"shadow"}`.
7. Run the first call from `docs/FIRST_CALL.md`.

## What's in it

| Path | What it is |
| --- | --- |
| `src/job.ts` | The one job. `decide()` works out the answer with no side effects; `act()` does it. The example sorts enquiries: replace it. |
| `src/switch.ts` | `JOB_MODE`: `off` (by hand), `shadow` (decide and log, don't act), `assisted` (act only when `decide()` is confident), `live`. Anything else falls back to shadow. |
| `api/run.ts` | `POST /api/run` with an `x-job-secret` header. Whatever triggers the job calls this. `GET /api/run` shows the mode. |
| `test/end-to-end.test.ts` | Sends requests through the webhook in every mode and checks the record arrives (once, with a stable idempotency key) at a local stand-in for the client's destination. |
| `public/`, `vercel.json` | Keep Vercel from serving the source files as static pages. |
| `cases/cases.json` | 10 to 30 real past cases with the right answer and why. Frozen once agreed; add each new mistake found. |
| `scripts/run-cases.ts` | The done-test. Runs every case through `decide()`, never `act()`. |
| `docs/` | Job sheet (page 1 is the client agreement), first call agenda, readiness and access, daily check-in note, runbook, 2- and 4-week usage check. |

## Commands

Needs Node 22.18 or later locally (it runs TypeScript directly). Vercel uses Node 22.

```bash
npm install
npm run cases    # the done-test on real cases
npm test         # the switch behaves
npm run verify   # types, tests and cases together
npm run rehearse # Vercel's own build, locally, no account needed
```

## Deploy rehearsal (19 Dec 2026)

`npm run rehearse` runs Vercel's real build locally. The first rehearsal found two problems, both fixed here:

- The compiled function still imported `../src/switch.ts`, which would have crashed on Vercel. `rewriteRelativeImportExtensions` in `tsconfig.json` fixes it.
- With no output folder, Vercel would have served `src/` and `tsconfig.json` as public files. `vercel.json` now serves only `public/`.

It also pinned Node to 22 (a `>=` range would float to the newest version). The built function was then called directly and answered both `GET` and `POST` correctly.

Not done yet: an actual deploy to a Vercel account, since this session can't create Vercel projects. Before the first client, run `npx vercel deploy` from a copy once and open `/api/run`.
