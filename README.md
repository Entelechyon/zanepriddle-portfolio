# zanepriddle.com

Personal website for Zane Priddle, based in Melbourne, Australia.

One-page site for Built-In Growth: the promise, the paid first week, what gets built, a demo slot, who it's a fit for, and one button to a short free-teardown request form, followed by a thank-you page.

## Form delivery

The teardown form saves requests in Postgres, sends the two existing Resend emails, and preserves the independent Kit opt-in. The private workflow is at `/admin/pipeline`.

See [client pipeline setup](docs/client-pipeline.md) for the schema, deployment order, environment variables, copy approval and isolated test procedure.

After a call is booked, the pipeline carries on through prototype shown, paid, week done, retainer and closed. The [delivery kit](delivery/README.md) explains each stage, and the [starter repo](https://github.com/Entelechyon/built-in-growth-starter) is the template for each client. Run `npm run db:migrate -- --apply` before deploying it (migrations 003 and 004 are additive).

## Live-call builds

Switched off unless `LIVE_CALL_MODE=on`. Each client repo's Build workflow reports every attempt to `POST /api/live/build-callback`, signed with `LIVE_CALLBACK_SECRET`. A failed attempt is retried up to 3 times through `LIVE_GITHUB_TOKEN` (a fine-grained token with Contents: write on client repos). A pass, a give-up or a deploy problem goes to your phone through ntfy (`NTFY_TOPIC`, a long random name). `npm run test:live` runs the checks; `test:live:e2e` runs the whole report loop against a local Postgres with GitHub and ntfy stubbed.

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
