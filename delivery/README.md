# Delivery kit

How a client goes from a free review to a handed-over system. The pipeline at `/admin/pipeline` tracks where each client is; the starter project holds the code and documents for each build.

The starter lives in its own private template repo, [Entelechyon/built-in-growth-starter](https://github.com/Entelechyon/built-in-growth-starter), so each client's workspace can be made from it. Paths below such as `JOB_SHEET.md` are in that repo. With `LIVE_CALL_MODE=on`, Call booked makes the workspace automatically and the first call runs from the live call page: see [WORKSPACE_RUNBOOK.md](WORKSPACE_RUNBOOK.md).

Sources: the first call run sheet, the first week scope and terms, the FDE delivery playbook (Claude Docs) and the 19 Dec 2026 delivery review.

## The two tests
Every first week has two tests, both written on page 1 of the job sheet and agreed before the first call:

1. **Test 1, on the first call:** the agreed past examples go through the working version, with the client watching. Pass and the fee is payable; fail and they owe nothing.
2. **Test 2, on Friday:** it works through their real tools, handles the odd cases and doesn't duplicate. The client runs it themselves. The result is **Live**, **Assisted** or **Held**.

Every outcome includes 14 days of free defect fixes after Friday.

## First-week limits (internal)
- One business process, one main trigger and one outcome
- Normally no more than two connected systems
- One person approves; one round of refinements inside the agreed scope
- No big migrations, no unchecked high-stakes decisions
- About 12 hours of my time, preparation and handover included. At A$1,200 that's A$100 an hour; at 20 hours it's A$60.
- One new paid build starting per week, until there's real delivery data

Anything bigger is split into later builds.

## Stage by stage

| Pipeline stage | What you do | Use | Dashboard |
| --- | --- | --- | --- |
| Teardown queued | Record the five-minute video: the one fix first and why, three other improvements, what one week could build, and one question | `REVIEW_VIDEO.md` | **Email the review** (lines start from the AI draft) |
| Teardown sent | They reply: send page 1 of the job sheet and the booking link | `JOB_SHEET.md` | **Open scope email** |
| Call booked | Make the workspace from the starter (automatic in live mode), load their examples, check access | the starter repo, `ACCESS.md`, `FIRST_CALL.md` | **Make workspace**, **Run readiness check** |
| (first call) | 90-minute working session, Test 1 | `FIRST_CALL.md`, live call page, `npm run cases` | **First-call test passed**, or **Close** with "First-call test not met (no charge)" |
| Prototype shown | Send the Stripe link; finish the agreed scope within two business days | Stripe payment link | **Save payment link**, **Open payment email**, **I've sent the payment email** |
| Prototype shown / Paid | Daily check-in notes, reverse demo, shadow run on day 4 | `CHECKIN_NOTE.md` | **Mark paid (checked in Stripe)** |
| Paid | Test 2 on Friday, handover | `RUNBOOK.md` | **Record Friday outcome** |
| Week done | Defect fixes for 14 days; 2- and 4-week usage checks; offer support or close | `USAGE_CHECK.md` | **Friday checks now pass: mark live**, **Open 2-week check email**, **Start retainer** |
| Retainer | A$390 a month: monitoring, monthly check, one improvement, one-business-day replies | `USAGE_CHECK.md` | **Log monthly check-in** |
| Closed | Always with a reason, so the pattern shows up later | | **Close with a reason** |

The week ends on the fifth business day counting the first session, so a Monday kickoff ends on Friday. Payment is due 7 days after the link goes out; the card turns red when it's late. Payment is checked by hand in Stripe: there's no webhook.

Apart from the review email, nothing after a review is sent emails the client by itself: the email buttons open a prefilled draft in your own mail app.

## After every client: harvest
Within a week of handover, copy anything reusable back into the starter repo's `src/components/` or `examples/`: a better `decide()` pattern, a connector, a check, a sharper line in a template. Strip the client's details first and add fictional cases.
