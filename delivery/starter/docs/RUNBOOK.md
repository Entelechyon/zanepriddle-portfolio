# Runbook: (system name)

For (client). Handed over (date). Keep this where the person who checks it can find it.

## What it does
One paragraph, plain words.

**It doesn't:**
-

## Where it lives
All in your own accounts.

| Part | Where | Who can change it |
| --- | --- | --- |
| Code | GitHub: (repo link) | |
| Hosting | Vercel: (project link) | |
| | | |

## The two-minute check
Do this (daily / weekly) until it's boring.

1. Open (where the output shows up).
2. Check (what right looks like).
3. If anything looks wrong, see "Switch it off".

## Switch it off
**Rollback trigger:** if it (the mistake that must never happen), switch it off. No need to call first.

1. Open Vercel, project (name), Settings, Environment Variables.
2. Set `JOB_MODE` to `off` and save.
3. Deployments, the latest one, Redeploy.
4. The job is now back to being done by hand. (What happens to work in progress.)

Other settings for `JOB_MODE`:
- `shadow`: works out each answer and logs it, but does nothing.
- `assisted`: acts only when it's sure; anything else waits for a person.
- `live`: acts on everything.

## Friday result
**Outcome:** Live / Assisted / Held (circle one) on (date)

- **Assisted:** (who) approves the uncertain ones at (where). It moves to live when (what has to be true).
- **Held:** it stays in `shadow` until (what I'm fixing). I fix it at no charge and tell you when it's ready to try again.

## If you find a problem
For 14 days after Friday, until (date), I fix any defect in the agreed work at no charge. Email me what happened and, if you can, the example it went wrong on. I'll reply within one business day. If it's doing harm, switch it off first (above), then email.

A defect means it doesn't do what this sheet and the job sheet say. New things it should do go on the list for a later build.

## Who to call
Zane Priddle · (email) · (phone)
After the defect-fix window, this is covered by ongoing support (A$390 a month) if you have it, or quoted separately.

## Before and after

| Measure (per week) | Before | At handover |
| --- | --- | --- |
| Times it happens | | |
| Minutes each time | | |
| Times it goes wrong | | |

## Handover checklist
- [ ] Test 1 passed on the first call (date)
- [ ] Test 2 result on Friday (date): Live / Assisted / Held, ___ of ___ cases
- [ ] Shadow run done on (date)
- [ ] Switch-off steps tried once by the owner
- [ ] Owner named: (name)
- [ ] My access removed, confirmed in writing (see `ACCESS.md`)
