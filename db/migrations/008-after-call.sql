-- After-call drafts: the list Zane approves once the call ends (final job
-- sheet, meeting summary, "what we agreed" email, payment email, access,
-- tonight's tasks, tomorrow's check-in, pipeline update). Nothing in it is
-- sent by the site: emails open in Zane's own mail app. The drafted text is
-- deleted with the call's transcript (30 days, or the longer date the client
-- agreed); the Test 1 answer and approval times stay. Also keeps each frozen
-- job sheet so the list can show the final one. Additive and safe to repeat.
BEGIN;
ALTER TABLE live_scopes ADD COLUMN IF NOT EXISTS job_sheet text;
CREATE TABLE IF NOT EXISTS live_wrapups (
  entry_id uuid PRIMARY KEY REFERENCES teardown_entries(id) ON DELETE CASCADE,
  drafts jsonb,
  approved jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  drafted_at timestamptz,
  error text,
  -- Zane's own answer: was the agreed first-call test shown and passed on the
  -- call? Only "shown" makes the fee payable; a passing build is not enough.
  test1 text CHECK (test1 IN ('shown', 'not-shown')),
  test1_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
