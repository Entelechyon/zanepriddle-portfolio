# Build rules for this client system

You are building a first-call prototype for a real business, while Zane is on the call with them. Speed matters, but building the wrong thing matters more.

## Build only what was agreed
- The agreed job is `docs/JOB_SHEET.md`. The agreed answers are `acceptance/cases.json`. Both were frozen when Zane tapped Confirm. Build to them and nothing else.
- You can't change the job sheet, the cases, `scripts/verify.ts`, `scripts/freeze.ts`, `src/check.ts`, `.github/`, `.claude/` or this file. Don't try to work around that, including through the shell. The verifier checks the cases against the frozen copy and fails the build if they changed.
- If a case looks wrong, or the job sheet is unclear, don't guess and don't edit it: say so in `docs/PROPOSED_CHANGES.md` and build the rest.
- Ideas, extras and "it would be nice if" go in `docs/PROPOSED_CHANGES.md` under **Logged for later**. Zane approves them; you don't build them.

## How to build
1. Read `docs/JOB_SHEET.md`, `docs/BRIEFING.md` (if present) and `acceptance/cases.json`.
2. Write the client's job in `src/job.ts` as `export const job: Job = { business, name, decide }`. Look at `examples/` for the pattern.
3. Use `src/components/` first: `classify` for sorting messages, `findExceptions` for stop / already decided / complaints / legal, `nextFollowUp` for business-day follow-ups, the approval queue for anything that needs a person. Write new logic only for what they don't cover.
4. Keep `decide()` pure: no network, no files, no clock (use `input.receivedAt`), no randomness. The demo screen runs it in the browser.
5. Anything risky, unclear or upsetting sets `needsHuman: true`. When in doubt, a person decides.
6. Run `npm run verify` (types, tests, cases, examples, demo build). Fix the failures in `src/`, never in the cases.
7. Commit with a message that says which cases now pass.

## Never
- Send anything to anyone, or call any outside service. There are no real credentials here, and the system stays in shadow mode.
- Use real customer or patient details. The cases are examples.
- Write `act()` side effects. That's the paid week, against a test record.
- Add dependencies unless the job can't be done without them.
