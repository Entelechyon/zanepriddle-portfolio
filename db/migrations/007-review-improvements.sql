-- The free review now covers the one fix first and why, three other improvements,
-- and what could be built in one week. Additive and safe to repeat.
-- review_finding now holds "the one fix first, and why".
BEGIN;
ALTER TABLE teardown_entries
  ADD COLUMN IF NOT EXISTS triage_improvements text[],
  ADD COLUMN IF NOT EXISTS triage_one_week text,
  ADD COLUMN IF NOT EXISTS review_improvements text[];
COMMIT;
