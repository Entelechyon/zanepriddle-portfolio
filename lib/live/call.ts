// The live call: notetaker controls, the transcript, the running draft, and
// Confirm (freeze the scope, commit it, start the build). Only Confirm, or
// Approve on a proposed change, starts a build.
import { randomBytes, randomUUID } from "node:crypto";
import { db } from "../pipeline/db";
import { live } from "./config";
import { briefing, callDate, host } from "./docs";
import { draftFromTranscript } from "./draft";
import { latestBuilds, startBuild } from "./builds";
import { commitFiles } from "./github";
import { createBot, leaveCall, pauseRecording, resumeRecording, startRecording } from "./recall";
import { casesJson, checkCases, jobSheetText, lockJson, proposedChangesText, sha256, type Draft } from "./scope";
import { getWorkspace, source } from "./workspace";
import { getEntry } from "../pipeline/store";
import { nameWords, redact, speakerLabels } from "./redact";

export type CallRow = {
  entry_id: string; bot_id: string | null; bot_state: string; endpoint_token: string; consent_at: Date | null;
  draft: Draft | null; draft_at: Date | null; draft_started_at: Date | null; draft_error: string | null;
  draft_through: string; scope_version: number;
  video_path: string | null; video_saved_at: Date | null; archive_error: string | null;
  keep_until: Date | null; keep_note: string | null; marketing_ok_at: Date | null;
};

export async function ensureCall(entryId: string): Promise<CallRow> {
  await db().query("INSERT INTO live_calls (entry_id, endpoint_token) VALUES ($1,$2) ON CONFLICT (entry_id) DO NOTHING",
    [entryId, randomBytes(24).toString("hex")]);
  return (await db().query<CallRow>("SELECT * FROM live_calls WHERE entry_id=$1", [entryId])).rows[0];
}

export async function addTranscript(entryId: string, src: "recall" | "paste", speaker: string | null, text: string) {
  const clean = text.replace(/\r/g, "").trim().slice(0, 20000);
  if (!clean) return false;
  await db().query("INSERT INTO live_transcript (entry_id, source, speaker, text) VALUES ($1,$2,$3,$4)", [entryId, src, speaker, clean]);
  return true;
}

/** A line from Recall, matched by the call's secret path token. Ignored unless recording. */
export async function recordRecallLine(token: string, speaker: string | null, text: string) {
  const { rows } = await db().query<{ entry_id: string }>(
    "SELECT entry_id FROM live_calls WHERE endpoint_token=$1 AND bot_state='recording'", [token]);
  if (!rows[0]) return false;
  return addTranscript(rows[0].entry_id, "recall", speaker, text);
}

export const recallWebhookUrl = (token: string) => `${live.siteOrigin()}/api/live/recall/${token}`;

export async function botAction(entryId: string, op: "send" | "consent" | "pause" | "resume" | "end") {
  const call = await ensureCall(entryId);
  const set = (state: string, extra = "") => db().query(`UPDATE live_calls SET bot_state=$2${extra}, updated_at=now() WHERE entry_id=$1`, [entryId, state]);
  if (op === "send") {
    const ws = await getWorkspace(entryId);
    if (!ws?.meeting_url) throw new Error("No meeting link: add it on the pipeline page");
    const bot = await createBot(ws.meeting_url, entryId);
    await db().query("UPDATE live_calls SET bot_id=$2, bot_state='joined', consent_at=NULL, updated_at=now() WHERE entry_id=$1", [entryId, bot]);
    return;
  }
  if (!call.bot_id) throw new Error("No notetaker in the call");
  if (op === "consent") {
    await startRecording(call.bot_id, recallWebhookUrl(call.endpoint_token));
    await set("recording", ", consent_at=COALESCE(consent_at, now())");
  } else if (op === "pause") {
    await pauseRecording(call.bot_id);
    await set("paused");
  } else if (op === "resume") {
    await resumeRecording(call.bot_id);
    await set("recording");
  } else {
    await leaveCall(call.bot_id).catch(() => null); // it may have left already
    await set("ended");
  }
}

/**
 * Refreshes the draft if there's new transcript and the last draft is older
 * than LIVE_DRAFT_SECONDS (or force). One refresh at a time per call.
 */
export async function refreshDraft(entryId: string, force = false) {
  const { rows } = await db().query<CallRow & { latest: string }>(
    `UPDATE live_calls c SET draft_started_at=now()
     FROM (SELECT max(id) AS latest FROM live_transcript WHERE entry_id=$1) t
     WHERE c.entry_id=$1 AND t.latest IS NOT NULL AND t.latest > c.draft_through
       AND (c.draft_started_at IS NULL OR c.draft_started_at < now() - interval '3 minutes')
       AND ($2 OR c.draft_at IS NULL OR c.draft_at < now() - make_interval(secs => $3))
     RETURNING c.*, t.latest`,
    [entryId, force, live.draftSeconds()],
  );
  const call = rows[0];
  if (!call) return false;
  try {
    const lines = (await db().query<{ speaker: string | null; text: string }>(
      "SELECT speaker, text FROM live_transcript WHERE entry_id=$1 AND id <= $2 ORDER BY id", [entryId, call.latest])).rows;
    const ws = await getWorkspace(entryId);
    // Send only what the draft needs: speakers as numbers, and emails, phone
    // numbers, street addresses and known names taken out first.
    const labels = speakerLabels(lines);
    const names = nameWords([(await getEntry(entryId))?.request.name, ...labels.keys()]);
    const draft = await draftFromTranscript({
      briefing: redact(briefing(await source(entryId, ws?.call_at ?? null)), names),
      previous: call.draft,
      scopeVersion: call.scope_version,
      transcript: redact(lines.map((l) => `${labels.get(l.speaker ?? "Speaker")}: ${l.text}`).join("\n"), names),
    });
    await db().query(
      "UPDATE live_calls SET draft=$2, draft_at=now(), draft_through=$3, draft_started_at=NULL, draft_error=NULL, updated_at=now() WHERE entry_id=$1",
      [entryId, JSON.stringify(draft), call.latest],
    );
    if (call.scope_version > 0) for (const text of draft.proposedChanges.slice(0, 20)) await addProposal(entryId, text);
    return true;
  } catch (error) {
    await db().query("UPDATE live_calls SET draft_started_at=NULL, draft_error=$2, updated_at=now() WHERE entry_id=$1",
      [entryId, String(error instanceof Error ? error.message : error).slice(0, 300)]);
    return false;
  }
}

export async function addProposal(entryId: string, text: string) {
  const clean = text.trim().slice(0, 1000);
  if (!clean) return;
  await db().query("INSERT INTO live_proposals (id, entry_id, text) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [randomUUID(), entryId, clean]);
}

export async function decideProposal(entryId: string, id: string, status: "build-now" | "later" | "not-doing" | "proposed") {
  await db().query("UPDATE live_proposals SET status=$3, decided_at=now() WHERE entry_id=$1 AND id=$2 AND status <> 'built'", [entryId, id, status]);
}

/** What Confirm will freeze, for the page's editable boxes. */
export async function confirmDefaults(entryId: string) {
  const call = await ensureCall(entryId);
  const ws = await getWorkspace(entryId);
  const src = await source(entryId, ws?.call_at ?? null);
  const draft = call.draft;
  const date = callDate(ws?.call_at?.toISOString() ?? null) ?? new Date().toISOString().slice(0, 10);
  return {
    jobSheet: draft ? jobSheetText(draft, host(src.website) || "(business)", date, call.scope_version + 1) : "",
    cases: draft ? casesJson(draft.cases, `${date}T09:00:00+11:00`) : "",
  };
}

/**
 * Confirm & Build: freezes scope version N+1 (cases, lock, job sheet, proposed
 * changes) in one commit on the client repo, then starts the build from it.
 */
export async function confirmScope(entryId: string, expectVersion: number, jobSheet: string, cases: string, note: string) {
  const check = checkCases(cases);
  if (!check.ok) throw new ScopeError(check.error);
  if (!jobSheet.trim()) throw new ScopeError("The job sheet is empty.");
  const ws = await getWorkspace(entryId);
  if (!ws?.repo) throw new ScopeError("No workspace repo yet: press Make workspace on the pipeline page.");
  const bumped = await db().query<{ scope_version: number }>(
    "UPDATE live_calls SET scope_version=scope_version+1, updated_at=now() WHERE entry_id=$1 AND scope_version=$2 RETURNING scope_version",
    [entryId, expectVersion]);
  if (!bumped.rows[0]) throw new ScopeError("Scope was already confirmed from another tab. Reload the page.");
  const version = bumped.rows[0].scope_version;
  try {
    const proposals = (await db().query<{ text: string; status: string; scope_version: number | null }>(
      "SELECT text, status, scope_version FROM live_proposals WHERE entry_id=$1 ORDER BY created_at", [entryId])).rows
      .map((p) => (p.status === "build-now" ? { ...p, status: "built", scope_version: version } : p));
    const at = new Date().toISOString();
    const frozenSha = await commitFiles(ws.repo, {
      "acceptance/cases.json": cases,
      "acceptance/LOCK.json": lockJson(version, cases, check.count, note || `Agreed on the call (scope v${version})`, at),
      "docs/JOB_SHEET.md": jobSheet.endsWith("\n") ? jobSheet : `${jobSheet}\n`,
      "docs/PROPOSED_CHANGES.md": proposedChangesText(proposals),
    }, `Freeze scope v${version}: ${check.count} agreed examples`);
    const casesSha = sha256(cases);
    await db().query("UPDATE live_proposals SET status='built', scope_version=$2 WHERE entry_id=$1 AND status='build-now'", [entryId, version]);
    await db().query("INSERT INTO live_scopes (entry_id, version, frozen_sha, cases_sha256, cases, note, job_sheet) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [entryId, version, frozenSha, casesSha, check.count, note, jobSheet]);
    const changes = proposals.filter((p) => p.scope_version === version && p.status === "built").map((p) => `- ${p.text}`).join("\n");
    const buildId = await startBuild({ entryId, repo: ws.repo, scopeVersion: version, frozenSha, casesSha256: casesSha,
      note: version > 1 && changes ? `Approved changes for scope v${version}:\n${changes}` : "" });
    await db().query("UPDATE live_scopes SET build_id=$3 WHERE entry_id=$1 AND version=$2", [entryId, version, buildId]);
    return { version, buildId };
  } catch (error) {
    // Nothing was frozen if the commit failed: let Zane press Confirm again.
    const frozen = await db().query("SELECT 1 FROM live_scopes WHERE entry_id=$1 AND version=$2", [entryId, version]);
    if (!frozen.rowCount) await db().query("UPDATE live_calls SET scope_version=$2 WHERE entry_id=$1 AND scope_version=$3", [entryId, expectVersion, version]);
    throw error;
  }
}

export class ScopeError extends Error {}

export async function callState(entryId: string) {
  const call = await ensureCall(entryId);
  const [lines, count, proposals, scopes, builds, ws] = await Promise.all([
    db().query<{ id: string; speaker: string | null; text: string; source: string }>(
      "SELECT id, speaker, text, source FROM (SELECT * FROM live_transcript WHERE entry_id=$1 ORDER BY id DESC LIMIT 30) t ORDER BY id", [entryId]),
    db().query<{ n: string }>("SELECT count(*) AS n FROM live_transcript WHERE entry_id=$1", [entryId]),
    db().query("SELECT id, text, status, scope_version FROM live_proposals WHERE entry_id=$1 ORDER BY created_at", [entryId]),
    db().query("SELECT version, frozen_sha, cases, frozen_at, build_id FROM live_scopes WHERE entry_id=$1 ORDER BY version", [entryId]),
    latestBuilds(entryId, 5),
    getWorkspace(entryId),
  ]);
  const keepUntil = call.keep_until ?? (call.consent_at ? new Date(call.consent_at.valueOf() + live.transcriptDays() * 86_400_000) : null);
  return {
    botState: call.bot_state, consentAt: call.consent_at,
    recording: { video: Boolean(call.video_path), savedAt: call.video_saved_at, error: call.archive_error, keepUntil, extended: Boolean(call.keep_until), keepNote: call.keep_note, marketingOk: call.marketing_ok_at }, scopeVersion: call.scope_version,
    draft: call.draft, draftAt: call.draft_at, drafting: Boolean(call.draft_started_at), draftError: call.draft_error,
    transcript: lines.rows, lineCount: Number(count.rows[0].n),
    proposals: proposals.rows, scopes: scopes.rows, builds,
    meetingUrl: ws?.meeting_url ?? null, repo: ws?.repo ?? null, pinnedPreview: ws?.preview_alias ? `https://${ws.preview_alias}` : null,
  };
}
