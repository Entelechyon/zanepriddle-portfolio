# zanepriddle.com

Personal website for Zane Priddle, based in Melbourne, Australia.

One-page site for Built-In Growth: the promise, the paid first week, what gets built, a demo slot, who it's a fit for, and one button to a short free-teardown request form, followed by a thank-you page.

## Form delivery

The teardown form saves requests in Postgres, sends the two existing Resend emails, and preserves the independent Kit opt-in. The private workflow is at `/admin/pipeline`.

See [client pipeline setup](docs/client-pipeline.md) for the schema, deployment order, environment variables, copy approval and isolated test procedure.

After a call is booked, the pipeline carries on through prototype shown, paid, week done, retainer and closed. The [delivery kit](delivery/README.md) explains each stage, and the [starter repo](https://github.com/Entelechyon/built-in-growth-starter) is the template for each client. Run `npm run db:migrate -- --apply` before deploying it (migrations 003 and 004 are additive).

## Live-call builds

Switched off unless `LIVE_CALL_MODE=on`; with it off the site behaves exactly as before. Setup, every setting, and the manual fallback for each step are in [delivery/WORKSPACE_RUNBOOK.md](delivery/WORKSPACE_RUNBOOK.md). In short:

- **Workspace on booking:** a Cal.com booking (`POST /api/live/calcom`) or "Mark call booked" makes the client's private repo from the starter template, a Vercel preview project, the build secrets, and a research briefing with a draft job sheet. Business facts only: no names or emails go into the repo.
- **Readiness check:** every 15 minutes `.github/workflows/live-readiness.yml` calls `POST /api/live/readiness`, which checks each call starting in 20 to 50 minutes and sends the result to your phone.
- **Live call page** (`/admin/pipeline/live/<id>`): Recall notetaker that records only after consent, transcript into a running draft (Claude), paste fallback, Confirm & Build (freezes the scope in the client repo and starts the build), proposed changes. Call video and transcript are kept in a private Vercel Blob store and the database for 30 days, longer only if the client agrees.
- **Build reports:** each client repo's Build workflow reports every attempt to `POST /api/live/build-callback`, signed with `LIVE_CALLBACK_SECRET`. A failed attempt is retried up to 3 times; a pass, a give-up or a deploy problem goes to your phone through ntfy.

`npm run test:live` runs the unit checks; `npm run test:live:e2e` runs the report loop, the workspace flow and the live call page (in a browser) against a local Postgres with GitHub, Vercel, Recall, Anthropic and ntfy stubbed. Migrations 003 to 006 are additive.

The first-week prices are `FOUNDING_PRICE` (first five clients) and `FIRST_WEEK_PRICE` in `app/page.tsx`. The demo video slot is a placeholder in the same file.

## Stack

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- npm

## Local development

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Validation

```bash
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

## Project structure

```text
app/
  layout.tsx                 Root metadata and shared layout
  page.tsx                   Homepage (Built-In Growth)
  teardown/                  Teardown request form
  thanks/                    Thank-you page
  api/teardown/route.ts      Intake, persistence and existing email flow
  components/SiteFrame.tsx   Shared header and footer
  StructuredData.tsx         Person JSON-LD
  robots.ts                  Crawler rules
  sitemap.ts                 Public sitemap
```

## Production

Create a production build:

```bash
npm run build
```

Run the production server:

```bash
npm run start
```

The canonical production URL is [https://zanepriddle.com](https://zanepriddle.com).
