# First call: 90-minute working session

Book 90 minutes. Aim to have it working by about minute 65. Finish early if it goes well.

## Before the call (my side)
- [ ] Client replied "agreed" to page 1 of `JOB_SHEET.md`, so both tests are fixed
- [ ] Their 3 to 5 examples are in `cases/cases.json`, names and contact details removed
- [ ] Starter copied, `client.json` filled, a safe test destination set in `JOB_DESTINATION_URL`
- [ ] Invites accepted and tested; any third-party costs listed for them to OK
- [ ] As much of `decide()` sketched as the examples allow

If something essential is missing (access, examples, the decision-maker), move the call. Don't start the week without it.

## Agenda

| Minutes | What happens |
| --- | --- |
| 0 to 10 | Confirm the outcome, the baseline numbers and the written scope |
| 10 to 20 | Watch them do the job once, on a real example |
| 20 to 25 | Read Test 1 back to them. Nothing new gets added to it |
| 25 to 65 | Build together on their examples |
| 65 to 80 | They run it themselves on the agreed examples (`npm run cases`, then the real tools) |
| 80 to 90 | Record the Test 1 result, payment link, check-in times and anything logged for later |

The buffer is in the build block: if a login is slow or something breaks, the build gets shorter, not the test.

## After the call
- Test 1 passed: in the pipeline press **First-call test passed**, save the Stripe link and send the payment email. Ask them to reply confirming the result.
- Test 1 failed: close it with "First-call test not met (no charge)". Say what you'd need to make it work, if anything.
