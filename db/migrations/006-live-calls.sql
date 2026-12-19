-- The live call: notetaker bot state, the transcript and the call video (kept
-- in Zane's own storage only, never in GitHub or at Recall, deleted after 30
-- days unless the client agreed to longer), the running draft, each frozen
-- scope version, and proposed changes. Additive and safe to repeat.
BEGIN;
CREATE TABLE IF NOT EXISTS live_calls (
  entry_id uuid PRIMARY KEY REFERENCES teardown_entries(id) ON DELETE CASCADE,
  bot_id text,
  bot_state text NOT NULL DEFAULT 'none'
    CHECK (bot_state IN ('none', 'joined', 'recording', 'paused', 'ended', 'failed')),
  endpoint_token text NOT NULL,
  consent_at timestamptz,
  draft jsonb,
  draft_at timestamptz,
  draft_started_at timestamptz,
  draft_error text,
  draft_through bigint NOT NULL DEFAULT 0,
  scope_version integer NOT NULL DEFAULT 0,
  video_path text,
  video_saved_at timestamptz,
  recall_media_deleted_at timestamptz,
  archive_attempts integer NOT NULL DEFAULT 0,
  archive_error text,
  keep_until timestamptz,
  keep_note text,
  marketing_ok_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS live_transcript (
  id bigserial PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES teardown_entries(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('recall', 'paste')),
  speaker text,
  text text NOT NULL CHECK (length(text) <= 20000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS live_transcript_entry ON live_transcript (entry_id, id);
CREATE INDEX IF NOT EXISTS live_transcript_age ON live_transcript (created_at);
CREATE TABLE IF NOT EXISTS live_scopes (
  entry_id uuid NOT NULL REFERENCES teardown_entries(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  frozen_sha text NOT NULL CHECK (frozen_sha ~ '^[0-9a-f]{40}$'),
  cases_sha256 text NOT NULL CHECK (cases_sha256 ~ '^[0-9a-f]{64}$'),
  cases integer NOT NULL,
  note text NOT NULL DEFAULT '',
  build_id uuid,
  frozen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entry_id, version)
);
CREATE TABLE IF NOT EXISTS live_proposals (
  id uuid PRIMARY KEY,
  entry_id uuid NOT NULL REFERENCES teardown_entries(id) ON DELETE CASCADE,
  text text NOT NULL CHECK (length(text) BETWEEN 1 AND 1000),
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'build-now', 'later', 'not-doing', 'built')),
  scope_version integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS live_proposals_text ON live_proposals (entry_id, lower(text));
COMMIT;
