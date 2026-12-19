-- Delivery stages after "Call booked": prototype shown, paid, week done, retainer, closed.
-- Also the Friday outcome, the defect-fix window and the first week a review recommends.
-- Additive: widens the status list and adds nullable columns. Safe to repeat.
BEGIN;
ALTER TABLE teardown_entries DROP CONSTRAINT IF EXISTS teardown_entries_status_check;
ALTER TABLE teardown_entries ADD CONSTRAINT teardown_entries_status_check CHECK (status IN
  ('New','Accepted','Declined','Teardown queued','Teardown sent','Call booked',
   'Prototype shown','Paid','Week done','Retainer','Closed'));
ALTER TABLE teardown_entries
  ADD COLUMN IF NOT EXISTS prototype_at timestamptz,
  ADD COLUMN IF NOT EXISTS week_ends date,
  ADD COLUMN IF NOT EXISTS payment_link text,
  ADD COLUMN IF NOT EXISTS payment_link_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS week_done_at timestamptz,
  ADD COLUMN IF NOT EXISTS usage_check_2w_at timestamptz,
  ADD COLUMN IF NOT EXISTS usage_check_4w_at timestamptz,
  ADD COLUMN IF NOT EXISTS retainer_at timestamptz,
  ADD COLUMN IF NOT EXISTS closed_at timestamptz,
  ADD COLUMN IF NOT EXISTS close_reason text,
  ADD COLUMN IF NOT EXISTS close_note text,
  ADD COLUMN IF NOT EXISTS friday_outcome text CHECK (friday_outcome IN ('Live','Assisted','Held')),
  ADD COLUMN IF NOT EXISTS defects_until date,
  ADD COLUMN IF NOT EXISTS review_finding text,
  ADD COLUMN IF NOT EXISTS review_friday text,
  ADD COLUMN IF NOT EXISTS review_proof text;
COMMIT;
