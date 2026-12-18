# Built-In Growth: client pipeline

## What happens

1. The existing teardown form saves the valid request and two mail jobs in one Postgres transaction. The existing Resend alert and confirmation still use their original addresses and copy; the alert adds decision links. The form has no visible changes. An email failure does not discard a saved request.
2. Claude drafts a fit note, first fix and suggested week after the response, if configured. These are internal notes, not a decision or a reservation. The model gets the business answers and suggested slots, not the name, email or website fields. Obvious contact strings are also stripped from answers; free text may still contain identifying or confidential information. A failed, skipped or interrupted draft never prevents manual triage.
3. The alert links expire after seven days. A link opens a screen and does not accept or decline an enquiry on its own. Sign in, then confirm. The private pipeline can also decide New entries without email links. Accept reserves the earliest open Monday-start week **after the current week** in Melbourne, three slots per week by default. The weekly cap is a setting in `lib/pipeline/config.ts`; accepting concurrently cannot overbook. Decreasing the cap does not revoke already reserved slots. The first free slot at the moment of acceptance wins; the AI’s earlier suggestion is not binding.
4. The accepted enquirer receives the confirmed week and a signed questionnaire link valid for 30 days. Submitting answers queues the teardown; you can also queue it without answers if you have enough context. The reserved week does not depend on questionnaire completion. The card is due on Friday of the reserved week.
5. In `/admin/pipeline`, paste an HTTPS video URL and press **Email teardown and booking link**. This marks it sent only after Resend accepts it. Actual inbox delivery is not guaranteed by acceptance. Mark a booked call yourself after seeing it in Cal.com; no webhook, automatic chasing or calendar changes.
6. **Overdue** appears first, followed by the six status groups; cards show due dates and next actions. If someone asks to stop, use **Stop further emails about this request**. Handle replies in the existing reply-to inbox. This is per request, does not undo messages already dispatched and does not change Kit preferences.

## Schema and deployment order

[Migration 001](../db/migrations/001-client-pipeline.sql) creates:
- `teardown_entries`: UUID, request (including explicit Kit opt-in), status, next action, local due date, unique week/slot reservation, triage state and drafts, optional questionnaire and video URL, and lifecycle timestamps.
- `teardown_mail`: one row per entry/mail kind, first attempt and lease timestamps, provider acceptance ID/time and a safe error summary. A single database transaction enqueues mail with the corresponding state change. No full signed links or raw provider responses are persisted.

Use [Neon on the existing Vercel project](https://vercel.com/docs/postgres). Give previews a **separate test database**. Use an isolated DB role with access only to this database; where practical, separate migration rights from the runtime role. Confirm the connection points to the intended database, then run `npm run db:migrate -- --apply` with the migration connection in `DATABASE_URL`. This is additive and must run **before** deploying this change; without the schema the new handler refuses intake rather than claiming it saved anything. There is no existing database-backed intake to backfill. Rolling back the app should not drop these tables. Keep the saved requests available to reconcile them. Set a retention/deletion policy before using real data; deleting an entry cascades to its mail records but does not delete mail from provider inboxes or logs.

| New Vercel env var | Purpose |
| --- | --- |
| `DATABASE_URL` | Required. Runtime Postgres URL (use Neon’s pooled, TLS connection). |
| `PIPELINE_ADMIN_PASSWORD` | Required to sign in. Generate an independent high-entropy password of at least 32 bytes. No default. |
| `PIPELINE_SIGNING_SECRET` | Required for signed links and the admin session. Generate a separate random secret of at least 32 bytes. Rotation invalidates existing links and sessions. |
| `ANTHROPIC_API_KEY` | Optional. Server-side only. Leave unset until you approve sharing the relevant free-text intake details with Anthropic. |
| `ANTHROPIC_MODEL` | Optional override; defaults to `claude-haiku-4-5-20251001`. |
| `CALCOM_BOOKING_URL` | Required for sending the video. The public HTTPS booking URL you choose. |
| `PIPELINE_EMAIL_MODE` | Set `test` in Preview; it accepts only fictional `.test` submissions, only addresses Resend mail to `delivered@resend.dev` and disables Kit. Set `live` **only after approving follow-up copy** in a Vercel Production deployment. If unset in Production, only the original two intake emails are enabled. |
| `PIPELINE_TEST_ORIGIN` | Optional Preview/local override for signed links (e.g. local loopback URL); default on Vercel Preview is `https://${VERCEL_URL}`. Production links use `https://zanepriddle.com`. |

Keep the existing `RESEND_API_KEY`, `TEARDOWN_TO_EMAIL`, `TEARDOWN_FROM_EMAIL`, `KIT_API_KEY`, and `KIT_TAG_NAME` in Production. Vercel system variables must be exposed so the app can tell Production from Preview. Preview should not inherit production provider keys or connect to the production database. If testing real Resend delivery later, use a test key and dummy applicant details; preview links may require Vercel preview access to open.

All new email copy is in [email-copy.ts](../lib/pipeline/email-copy.ts). Accept, decline and delivery are placeholder drafts awaiting approval. Use the Built-In Growth identity and a monitored reply-to address. Keep the messages tied to the request; do not add offers or move people to Kit without their existing separate opt-in. Review the final booking link/copy, contact details, privacy notice (Postgres storage and optional AI drafting) and manual stop-request handling before enabling real follow-ups. This is not a claim of legal compliance. See [ACMA email guidance](https://www.acma.gov.au/avoid-sending-spam) and [ACCC guidance on claims](https://www.accc.gov.au/business/advertising-and-promotions/false-or-misleading-claims).

## Recovery and testing

- No background scheduler or second service. If a send fails, check **Email delivery** and retry there. Resend idempotency keys and a short database lease limit duplicates, including when a provider accepted a message but did not return a usable response. After 23 hours of uncertainty, check Resend manually instead of blindly replaying. The admin dashboard reports both original intake mails. A new request normally sends both; if the alert fails, repairing that alert also tries the confirmation.
- The password protects all admin pages and mutations; signed decision links are not a substitute for logging in. Use long random credentials and keep Preview deployment protection on. Intake’s existing honeypot is not a substitute for production abuse monitoring.
- Run `npm ci`, `npm run lint`, `npx tsc --noEmit`, and `npm run build`. The existing next/font setup needs access to Google Fonts at build time.
- For the end-to-end test use a fresh, disposable local Postgres database named `pipeline_test`. Install Playwright Chromium with `npx playwright install chromium` or set `PIPELINE_TEST_CHROMIUM` to a suitable local binary. Set `PIPELINE_TEST_DATABASE_URL` for that loopback DB and run `npm run test:pipeline`. The test applies the migration, starts Next locally, uses a real browser and intercepts provider calls. It does not contact Claude, Resend, Cal.com or Kit. Use `PIPELINE_TEST_USE_BUILD=1` to run it against `next start` after building. Keep production credentials out of the test shell.
- Run `npm run test:kit` to check the existing subscriber and tag calls against a local mock. Use Node 22.18+ or Node 24 for this test.
