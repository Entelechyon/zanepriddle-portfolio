-- One workspace per client: the repo and preview made from the starter when
-- the call is booked, the call details, and the last readiness check.
-- Additive and safe to repeat.
BEGIN;
CREATE TABLE IF NOT EXISTS live_workspaces (
  entry_id uuid PRIMARY KEY REFERENCES teardown_entries(id) ON DELETE CASCADE,
  repo text CHECK (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  vercel_project_id text,
  preview_alias text,
  call_at timestamptz,
  meeting_url text CHECK (meeting_url IS NULL OR meeting_url ~ '^https://'),
  booking_uid text UNIQUE,
  steps jsonb NOT NULL DEFAULT '{}'::jsonb,
  ready_at timestamptz,
  readiness jsonb,
  readiness_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS live_workspaces_call ON live_workspaces (call_at);
COMMIT;
