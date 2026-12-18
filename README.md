# zanepriddle.com

Personal website for Zane Priddle, based in Melbourne, Australia.

One-page site for Built-In Growth: the promise, the paid first week, what gets built, a demo slot, who it's a fit for, and one button to a short free-teardown request form, followed by a thank-you page.

## Form delivery

`POST /api/teardown` emails each request to Zane through [Resend](https://resend.com), then sends the enquirer a one-off confirmation (no list, replies go to Zane). Set these in Vercel:

- `RESEND_API_KEY` (required to deliver; without it, requests are only logged)
- `TEARDOWN_TO_EMAIL` (default `zane@zanepriddle.com`)
- `TEARDOWN_FROM_EMAIL` (default `Zane Priddle <zane@zanepriddle.com>`; zanepriddle.com is verified in Resend)

The first-week prices are `FOUNDING_PRICE` (first five clients) and `FIRST_WEEK_PRICE` in `app/page.tsx`. The demo video slot is a placeholder in the same file.

## Pipeline (private)

Every form entry is also saved to a small pipeline at `/pipeline`, so nothing lives only in the inbox. Every open entry has a stage, a next action and a due date, and the list shows the soonest due first, with overdue ones flagged.

1. The form saves the entry, then emails Zane as before, now with a signed link to review it.
2. Claude reads the entry and the owner's website and drafts a triage: fit (strong, possible, weak), why, the first fix, questions to ask and red flags. It's a draft; Zane decides.
3. From the entry, Zane can accept (emails the next week with a free slot, 3 teardowns a week), ask for missing info, or decline (with an optional kind email).
4. Once the video is recorded, Zane pastes its link and the teardown goes out with the booking link.
5. Later stages (call booked, prototype shown, paid, week done, continuing, closed with a reason) are moved by hand on the entry page, with a history of every change.

Set these in Vercel to turn it on (without `DATABASE_URL` the form keeps working by email alone):

- `DATABASE_URL`: a Postgres database, e.g. Neon from the Vercel Marketplace. Tables are created on first use.
- `PIPELINE_PASSWORD`: to sign in at `/pipeline/login`
- `PIPELINE_SECRET`: 16+ random characters, signs the review links and the sign-in cookie
- `ANTHROPIC_API_KEY`: for the triage (without it, entries skip straight to review)
- `CAL_BOOKING_URL`: the first-call booking link in the teardown email (without it, the email says to reply)
- `PIPELINE_TEST_RECIPIENT` (optional): sends every pipeline email to this test address instead of the enquirer. Use it on preview deployments.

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
  api/teardown/route.ts      Form handler (Resend email)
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
