-- After-call drafts: the list Zane approves once the call ends (final job
-- sheet, meeting summary, "what we agreed" email, payment email, access,
-- tonight's tasks, tomorrow's check-in, pipeline update). Nothing in it is
-- sent by the site: emails open in Zane's own mail app. Also keeps each frozen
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
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
