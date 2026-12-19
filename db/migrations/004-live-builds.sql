-- Live-call builds: one row per build (Confirm & Build, or an approved change),
-- updated as each attempt reports back. Additive and safe to repeat.
BEGIN;
CREATE TABLE IF NOT EXISTS live_builds (
  id uuid PRIMARY KEY,
  entry_id uuid REFERENCES teardown_entries(id) ON DELETE SET NULL,
  repo text NOT NULL CHECK (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  scope_version integer NOT NULL CHECK (scope_version > 0),
  frozen_sha text NOT NULL CHECK (frozen_sha ~ '^[0-9a-f]{40}$'),
  cases_sha256 text NOT NULL CHECK (cases_sha256 ~ '^[0-9a-f]{64}$'),
  start_ref text NOT NULL,
  note text NOT NULL DEFAULT '',
  attempt integer NOT NULL DEFAULT 1 CHECK (attempt BETWEEN 1 AND 3),
  status text NOT NULL DEFAULT 'running'
    CHECK (status IN ('running','passed','failed','build-error','deploy-error','gave-up')),
  summary text,
  log text,
  tampered text,
  branch text,
  sha text,
  preview_url text,
  pinned_url text,
  run_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS live_builds_entry ON live_builds (entry_id, created_at DESC);
COMMIT;
