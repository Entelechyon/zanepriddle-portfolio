BEGIN;
CREATE TABLE IF NOT EXISTS teardown_entries (
  id uuid PRIMARY KEY,
  request jsonb NOT NULL,
  status text NOT NULL DEFAULT 'New' CHECK (status IN
    ('New','Accepted','Declined','Teardown queued','Teardown sent','Call booked')),
  next_action text NOT NULL,
  due_date date,
  teardown_week date CHECK (extract(isodow FROM teardown_week) = 1),
  teardown_slot integer CHECK (teardown_slot > 0),
  CHECK ((teardown_week IS NULL) = (teardown_slot IS NULL)),
  UNIQUE (teardown_week, teardown_slot),
  triage_state text NOT NULL DEFAULT 'pending' CHECK (triage_state IN ('pending','ready','skipped','failed')),
  triage_fit text,
  triage_first_fix text,
  triage_suggested_week date,
  questionnaire jsonb,
  video_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  questionnaire_at timestamptz,
  teardown_sent_at timestamptz,
  contact_stopped_at timestamptz,
  call_booked_at timestamptz
);
CREATE INDEX IF NOT EXISTS teardown_entries_work ON teardown_entries (status, due_date, created_at);

CREATE TABLE IF NOT EXISTS teardown_mail (
  entry_id uuid NOT NULL REFERENCES teardown_entries (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('alert','confirmation','accepted','declined','teardown')),
  created_at timestamptz NOT NULL DEFAULT now(),
  first_attempt_at timestamptz,
  lease_until timestamptz,
  sent_at timestamptz,
  provider_id text,
  last_error text,
  PRIMARY KEY (entry_id, kind)
);
COMMIT;
