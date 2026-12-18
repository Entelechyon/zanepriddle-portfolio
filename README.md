# zanepriddle.com

Personal website for Zane Priddle, based in Melbourne, Australia.

One-page site for Built-In Growth: the promise, the paid first week, what gets built, a demo slot, who it's a fit for, and one button to a short free-teardown request form, followed by a thank-you page.

## Form delivery

`POST /api/teardown` emails each request to Zane through [Resend](https://resend.com), then sends the enquirer a one-off confirmation (no list, replies go to Zane). The confirmation only sends once `TEARDOWN_FROM_EMAIL` is on the verified zanepriddle.com domain. Set these in Vercel:

- `RESEND_API_KEY` (required to deliver; without it, requests are only logged)
- `TEARDOWN_TO_EMAIL` (default `zane@zanepriddle.com`)
- `TEARDOWN_FROM_EMAIL` (default Resend's test sender; set to e.g. `Zane Priddle <zane@zanepriddle.com>` once zanepriddle.com is verified in Resend)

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
