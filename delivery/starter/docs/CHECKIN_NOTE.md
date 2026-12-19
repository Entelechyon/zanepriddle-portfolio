# Daily check-in note

Send the same day as each check-in. Keep it under a screen. Copy this block once per day.

---

**Day ___ of 5 · (date)**

**Since last time:** what was built or fixed, in plain words.

**You clicked through:** what the client did themselves on the call, and what happened. (Reverse demo: they drive, I watch.)

**Real cases:** ___ of ___ pass (`npm run cases`). Most common failure:

**Requests:**
- **Building now** (small, fixes the agreed job):
- **Logged for later** (bigger, or a new job):
- **Not doing** (won't fix the real problem), and why:

**Waiting on you:** access, answers or examples I need, and by when.

**Next check-in:** (date and time)

---

## Shape of the week

| Day | What happens |
| --- | --- |
| 1 | First session (90 minutes): Test 1 on the agreed examples, payment link sent. Build that night. |
| 2 | Run the full test set; fix the most common failure first; rerun. |
| 3 | Reverse demo: the client clicks through it themselves. |
| 4 | Shadow run: `JOB_MODE=shadow` on live work, nothing acted on. If no live work turns up, run held-back past cases instead and say so. Add each new mistake to the cases. |
| 5 | Test 2. Record the outcome: **Live**, **Assisted** (`JOB_MODE=assisted`, a person approves the uncertain ones) or **Held** (stays in `shadow` or `off` while I fix it). Hand over the runbook either way. |

Keep an eye on hours: the first week is meant to fit in about 12 of mine, preparation and handover included. Log them at the bottom of each note.
