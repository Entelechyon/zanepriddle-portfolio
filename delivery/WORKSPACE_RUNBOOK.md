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

## On the call

Open the entry on the pipeline page and press **Open live call page**.

1. **Send notetaker.** It joins the meeting but doesn't record.
2. **Ask for consent** using the script on the page. Everyone on the call must agree. Then press **Consent given: start recording**. If anyone says no, press **Remove notetaker** and type notes into the paste box instead.
3. **Talk.** The transcript feeds a draft every ~45 seconds: the job, what starts it, what done looks like, numbers to confirm out loud (the fast transcript drops decimal points), exceptions, and example cases. Nothing builds yet.
4. **Review scope before building.** Read the job sheet and examples back to the owner, edit anything, then **Confirm and build**. That freezes scope v1 in one commit on the client repo and starts the build. Your phone gets the result; the pinned preview link appears on the page.
5. **After Confirm**, new ideas land in **Proposed changes** (from the draft or typed by you). Mark them Build now, Later or Not doing. Build now items go into the next scope version when you confirm it.
6. **Pause** any time (for example when they share something private). **Remove notetaker** at the end.

**Recording:** after the call the 15-minute job copies the video from Recall into your private Vercel Blob store and deletes it at Recall (Recall keeps it 72 hours at most). Video and transcript are deleted 30 days after consent. If the client agrees to longer, press **Client agreed: keep 12 months**. Marketing clips need the client's separate permission: press **Client agreed: clips for marketing** and get it in writing too. Raw transcripts and video never go into GitHub.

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
| `RECALL_API_KEY` / `RECALL_REGION` | Recall.ai API key and your account's region (e.g. `us-west-2`). |
| `RECALL_WEBHOOK_SECRET` | Recall dashboard → Webhooks → workspace secret (starts with `whsec_`). Transcript webhooks without a valid signature are refused. |
| Blob store | Vercel → project → Storage → Create → Blob, access **Private**, connected to this project. Vercel adds the credentials. |
| `LIVE_DRAFT_MODEL` | Optional. Default `claude-opus-5-5`. Roughly US$5-10 of tokens per 90-minute call at one draft every ~45 seconds (estimate, not measured). `claude-sonnet-5-5` would be about half that. |
| `LIVE_WRAPUP_MODEL` | Optional. Default `claude-opus-5-5`, medium effort. Drafts the after-call list once per call (estimate: under US$1 a call, not measured). |
| `LIVE_TRANSCRIPT_DAYS` | Optional. Default 30. |
| `NTFY_TOPIC` | A long random topic name; subscribe to it in the ntfy app. `NTFY_SERVER` defaults to `https://ntfy.sh`. |
| `LIVE_REPO_OWNER`, `LIVE_STARTER_REPO`, `LIVE_SITE_ORIGIN` | Defaults: `Entelechyon`, `Entelechyon/built-in-growth-starter`, `https://zanepriddle.com`. |

Also:
- Run the migrations (`npm run db:migrate -- --apply`): 004, 005 and 006 are additive.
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
| Notetaker fails | Remove it and type or paste notes into the live call page (or dictate locally with Handy and paste). The draft works the same. |
| Video not saved | You get a phone alert after ~2 hours of failed tries. Download it from the Recall dashboard within 72 hours of the call. |
| Whole system down | Run the call with the starter cloned locally: `scripts/local-build.sh` in the starter does the same build-and-verify loop on your Mac. |

## After the call

When you press **Remove notetaker**, the live call page drafts the after-call list: final job sheet, meeting summary, "what we agreed" email, the first-call test (Test 1), payment email, outstanding access, tonight's tasks, tomorrow's check-in agenda, and the pipeline update. Each item waits for your **Approve**. Approved emails open in your own mail app; the site never sends them.

**The fee becomes payable only when you answer "Yes: shown and passed on the call" for Test 1.** A passing build is shown as evidence but never counts on its own. Until you answer, there is no payment email and the pipeline doesn't move. "No: not shown" closes the entry with no charge.

**What goes to Claude.** The after-call draft gets no transcript: only the research briefing, the frozen job sheet, the call's working draft (without the example messages), proposed changes and build results. Before anything is sent, during the call or after it, speakers become "Speaker 1, 2...", and emails, phone numbers, street addresses and the enquirer's and speakers' names are replaced with [email], [phone], [address] and [name] (`lib/live/redact.ts`). This catches the common cases, not every one: keep customer details off the call (example data only).

**How long it's kept.** The drafted list and your edits are deleted with the call's transcript: 30 days after consent, or the longer date the client agreed to (checked every 15 minutes). What stays: your Test 1 answer, which items you approved and when, the pipeline status, and the frozen job sheet (business facts, also in the client repo). Emails you send stay in your own mailbox under its own retention.

**Notetaker:** keep it off for real calls until a lawyer has reviewed the consent wording and the data flow. Type notes into the live call page instead; the list drafts from them the same way (**Draft the after-call list now**).

No notetaker? Press **Draft the after-call list now**. If drafting fails, fill the PR 9 templates by hand (`lib/pipeline/delivery-copy.ts` and the pipeline page's email buttons).

Needs migration `008-after-call.sql` before deploy.
