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

To check it without acting, set `JOB_MODE` to `shadow`: it works out each answer and logs it, but does nothing.

## Who to call
Zane Priddle · (email) · (phone)
After the week this is (best effort / covered by the retainer).

## Before and after

| Measure (per week) | Before | At handover |
| --- | --- | --- |
| Times it happens | | |
| Minutes each time | | |
| Times it goes wrong | | |

## Handover checklist
- [ ] Done-test passed on (date): ___ of ___ cases
- [ ] Shadow run done on (date)
- [ ] Switch-off steps tried once by the owner
- [ ] Owner named: (name)
- [ ] My access removed, confirmed in writing (see `ACCESS.md`)
