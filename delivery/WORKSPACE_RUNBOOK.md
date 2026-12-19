# Live-call workspace runbook

What happens between "call booked" and the call, how to switch it on, and what to do by hand when a step fails. Everything here is off until `LIVE_CALL_MODE=on` in Vercel.

## What happens automatically

1. **Booking.** Cal.com sends `BOOKING_CREATED` (or `BOOKING_RESCHEDULED`) to `https://zanepriddle.com/api/live/calcom`. The attendee's email is matched to a pipeline entry at "Teardown sent" or "Call booked". The call time and meeting link are saved and the entry moves to "Call booked". No match: you get a phone alert and nothing else happens.
2. **Workspace.** In the background (also when you press "Mark call booked" on the pipeline page):
   - **Repo:** a private repo `Entelechyon/client-<site>-<4 chars>` made from `Entelechyon/built-in-growth-starter`. If it already exists it's reused.
   - **Vercel:** a project of the same name, not linked to Git (only the build runner deploys), with `JOB_MODE=shadow`. The pinned preview will be `<name>-demo.vercel.app`.
   - **Secrets:** `ANTHROPIC_API_KEY`, `VERCEL_TOKEN`, `LIVE_CALLBACK_SECRET`, and `CLAUDE_CODE_OAUTH_TOKEN` if set, sealed with the repo's key; variables `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `PREVIEW_ALIAS`, `LIVE_CALLBACK_URL`.
   - **Docs:** `docs/BRIEFING.md` (from the enquiry, triage research and questionnaire), a draft `docs/JOB_SHEET.md` (only while it's still the blank template, so a confirmed sheet is never overwritten), and `client.json`. Business facts only.
   Each step's result shows in the "Live-call workspace" panel on the entry. If any step fails you get a phone alert.
3. **Readiness check.** Every 15 minutes a GitHub Action asks the site to check calls starting in 20 to 50 minutes (once an hour per call). It checks the repo and briefing, that the starter's Verify run passed in the new repo, the secrets and variables, the Vercel project, that the Claude API key works, and the call time and meeting link. The result goes to your phone and the panel. You can also press "Run readiness check" at any time.

## Switching it on

Set these in Vercel (Production), then redeploy:

| Setting | What it is |
| --- | --- |
| `LIVE_CALL_MODE` | `on` |
| `LIVE_GITHUB_TOKEN` | Fine-grained token, resource owner Entelechyon, **All repositories** (new client repos must be covered). Repository permissions: Administration read/write (create repos), Contents read/write, Secrets read/write, Variables read/write, Actions read, Metadata read. |
| `LIVE_VERCEL_TOKEN` / `LIVE_VERCEL_TEAM_ID` | Vercel token scoped to the "Zane on Fire" team, and that team's id. Also copied into each client repo for deploys. |
| `LIVE_ANTHROPIC_API_KEY` | API key for the build agent (falls back to `ANTHROPIC_API_KEY`). The guarantee doesn't depend on subscription limits. |
| `LIVE_CLAUDE_CODE_OAUTH_TOKEN` | Optional. From `claude setup-token`; used first, with the API key as fallback. |
| `LIVE_CALLBACK_SECRET` | 32+ random characters. Signs build reports. |
| `CALCOM_WEBHOOK_SECRET` | The secret you type into the Cal.com webhook. |
| `LIVE_CRON_SECRET` | 32+ random characters. Also add it as a GitHub Actions secret on this repo (`LIVE_CRON_SECRET`) for the readiness schedule. |
| `NTFY_TOPIC` | A long random topic name; subscribe to it in the ntfy app. `NTFY_SERVER` defaults to `https://ntfy.sh`. |
| `LIVE_REPO_OWNER`, `LIVE_STARTER_REPO`, `LIVE_SITE_ORIGIN` | Defaults: `Entelechyon`, `Entelechyon/built-in-growth-starter`, `https://zanepriddle.com`. |

Also:
- Run `db/migrations/004-live-builds.sql` and `005-live-workspaces.sql` against the production database.
- Tick **Template repository** in the starter repo's settings (GitHub won't generate from it otherwise).
- In Cal.com: Settings → Developer → Webhooks → new webhook to `https://zanepriddle.com/api/live/calcom`, triggers Booking created and Booking rescheduled, with the secret above.

## When something fails (manual fallback)

Press **Make workspace again** first: every step is safe to repeat and only redoes what's missing. If it still fails:

| Step | By hand |
| --- | --- |
| Repo | github.com/new → Repository template: built-in-growth-starter → owner Entelechyon, private, name as shown in the panel. Then press Make workspace again to fill in the rest. |
| Vercel | Vercel → Add New → Project → don't import Git; name as shown. Add env `JOB_MODE=shadow`. Copy the project id and team id into the repo's Actions variables. |
| Secrets | Repo → Settings → Secrets and variables → Actions. Add the secrets and variables listed above. |
| Briefing | Copy the enquiry, triage notes and questionnaire from the pipeline page into `docs/BRIEFING.md`, leaving out names and emails. |
| Readiness | Open the repo's Actions tab and run Verify by hand; open the Vercel project; check the call time and link on the panel. |
| Whole system down | Run the call with the starter cloned locally: `scripts/local-build.sh` in the starter does the same build-and-verify loop on your Mac. |
