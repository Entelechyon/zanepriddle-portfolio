# Client system starter

Copy this folder for each new client. It gives every build the same bones: one job, an off/shadow/live switch, a real-case test set, a webhook to trigger it, and the five delivery documents.

## New client in ten minutes

1. Create a private GitHub repo **in the client's account** (or in yours, transferred at handover) and copy this folder's contents into it.
2. Fill in `client.json`: the client, the job, decision-maker, owner, dates, the check-in booking link and the pipeline entry link.
3. Fill in `docs/JOB_SHEET.md` from Part 2 of the questionnaire before the first call.
4. Work through `docs/ACCESS.md` with the client: invites, not passwords.
5. Create a Vercel project **in the client's Vercel account**, linked to the repo. Set `JOB_MODE=shadow` and a long random `JOB_WEBHOOK_SECRET` (see `.env.example`).
6. On the first call, put their 3 to 5 real examples in `cases/cases.json`, write `decide()` and `act()` in `src/job.ts`, and run `npm run cases`.

## What's in it

| Path | What it is |
| --- | --- |
| `src/job.ts` | The one job. `decide()` works out the answer with no side effects; `act()` does it. The example sorts enquiries: replace it. |
| `src/switch.ts` | `JOB_MODE`: `off` (by hand), `shadow` (decide and log, don't act), `live`. Anything else falls back to shadow. |
| `api/run.ts` | `POST /api/run` with an `x-job-secret` header. Whatever triggers the job calls this. |
| `cases/cases.json` | 10 to 30 real past cases with the right answer and why. Frozen once agreed; add each new mistake found. |
| `scripts/run-cases.ts` | The done-test. Runs every case through `decide()`, never `act()`. |
| `docs/` | Job sheet, access and readiness, daily check-in note, runbook, 2- and 4-week usage check. |

## Commands

Needs Node 22.18 or later (it runs TypeScript directly).

```bash
npm install
npm run cases    # the done-test on real cases
npm test         # the switch behaves
npm run verify   # types, tests and cases together
```

## Not tested yet

The code, tests and cases run locally. Deploying `api/run.ts` to Vercel as a plain function has not been tried yet; check it on the first client and fix this README if a setting is needed. If the job needs a page or a dashboard rather than a webhook, start a Next.js app and move `src/` into it.
