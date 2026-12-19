# Delivery kit

How a client goes from a booked call to a handed-over system. The pipeline at `/admin/pipeline` tracks where each client is; the starter project holds the code and documents for each build.

The starter now lives in its own private template repo, [Entelechyon/built-in-growth-starter](https://github.com/Entelechyon/built-in-growth-starter), so each client's workspace can be made from it. Paths below such as `JOB_SHEET.md` are in that repo.

Sources: the first call run sheet, the first week scope and terms, and the FDE delivery playbook (Claude Docs).

## Stage by stage

| Pipeline stage | What you do | Use | Dashboard button |
| --- | --- | --- | --- |
| Call booked | Copy the starter, fill the job sheet and briefing from the questionnaire and research, tick the readiness list | the starter repo, `JOB_SHEET.md`, `BRIEFING.md`, `ACCESS.md` | |
| (first call) | Outcome, baseline, watch it done, agree the done-test and `npm run freeze`, build, show the demo screen | Run sheet, `npm run verify`, demo screen | **Done-test met: prototype shown**, or **Close** with "Done-test not met on the first call (no charge)" |
| Prototype shown | Paste the Stripe payment link, open the payment email, send it | Stripe payment link | **Save payment link**, **Open payment email**, **I've sent the payment email** |
| Prototype shown / Paid | Finish the agreed scope within two business days; daily check-in notes; shadow run on day 4 | `CHECKIN_NOTE.md`, `JOB_MODE=shadow` | **Mark paid (checked in Stripe)** |
| Paid | Go/no-go on day 5 against the done-test, switch to live, hand over | `RUNBOOK.md` | **Go/no-go passed: week done** |
| Week done | 2-week and 4-week usage checks against the baseline, then offer the retainer or close | `USAGE_CHECK.md` | **Open 2-week check email**, **2-week check done**, **4-week check done**, **Start retainer** |
| Retainer | Monthly: spot-check, rerun cases, one improvement | `npm run cases` | **Log monthly check-in** |
| Closed | Always with a reason, so the pattern shows up later | | **Close with a reason** |

Payment is due 7 days after the link goes out; the card turns red when it's late. Payment is checked by hand in Stripe: there's no webhook. A late payment after the week is done is still recorded with **Mark paid**.

The dashboard never emails a client by itself in this part of the pipeline. The email buttons open a prefilled draft in your own mail app to check and send.

## After every client: harvest

Within a week of handover, copy anything reusable back into the starter repo's `src/components/` or `examples/`: a better `decide()` pattern, a connector, a check, a sharper line in a template. Strip the client's details first and add fictional cases. Each client should make the next one faster.
