// Call recordings in Zane's own storage (a private Vercel Blob store). After a
// call ends, the video is copied from Recall and deleted there. Video and
// transcript are deleted 30 days after consent, unless the client agreed to
// keep them longer. Marketing use needs the client's separate permission.
import { del, get, put } from "@vercel/blob";
import { db } from "../pipeline/db";
import { live } from "./config";
import { deleteMedia, videoUrl } from "./recall";
import { notify } from "./notify";

export const blobReady = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);

/** Copies finished call videos into private storage, then deletes them at Recall. Run by the 15-minute job. */
export async function archiveEndedCalls() {
  if (!blobReady() || !live.recallApiKey()) return 0;
  const { rows } = await db().query<{ entry_id: string; bot_id: string; archive_attempts: number }>(
    `SELECT entry_id, bot_id, archive_attempts FROM live_calls
     WHERE (bot_state='ended' OR consent_at < now() - interval '3 hours') AND consent_at IS NOT NULL AND bot_id IS NOT NULL AND recall_media_deleted_at IS NULL
       AND archive_attempts < 16 ORDER BY updated_at LIMIT 2`);
  let saved = 0;
  for (const call of rows) {
    try {
      let path = (await db().query<{ video_path: string | null }>("SELECT video_path FROM live_calls WHERE entry_id=$1", [call.entry_id])).rows[0]?.video_path;
      if (!path) {
        const url = await videoUrl(call.bot_id);
        if (!url) throw new Error("Recall is still processing the video");
        const res = await fetch(url, { signal: AbortSignal.timeout(240_000) });
        if (!res.ok || !res.body) throw new Error(`Recall download answered ${res.status}`);
        const blob = await put(`calls/${call.entry_id}/${call.bot_id}.mp4`, res.body, {
          access: "private", contentType: "video/mp4", multipart: true, addRandomSuffix: false, allowOverwrite: true,
        });
        path = blob.pathname;
        await db().query("UPDATE live_calls SET video_path=$2, video_saved_at=now(), archive_error=NULL WHERE entry_id=$1", [call.entry_id, path]);
      }
      await deleteMedia(call.bot_id);
      await db().query("UPDATE live_calls SET recall_media_deleted_at=now() WHERE entry_id=$1", [call.entry_id]);
      saved++;
    } catch (error) {
      const attempts = call.archive_attempts + 1;
      const message = String(error instanceof Error ? error.message : error).slice(0, 300);
      await db().query("UPDATE live_calls SET archive_attempts=$2, archive_error=$3 WHERE entry_id=$1", [call.entry_id, attempts, message]);
      if (attempts === 8) {
        await notify({ title: "Call video not saved yet", message: `${message}. Recall deletes it 72 hours after the call: download it from the Recall dashboard if this keeps failing.`, click: `${live.siteOrigin()}/admin/pipeline/live/${call.entry_id}`, priority: "high" });
      }
    }
  }
  return saved;
}

/**
 * Deletes videos and transcripts past their keep date: 30 days after consent
 * (LIVE_TRANSCRIPT_DAYS), or the later date the client agreed to.
 */
export async function purgeRecordings() {
  const days = live.transcriptDays();
  const expired = (await db().query<{ entry_id: string; video_path: string | null }>(
    `SELECT entry_id, video_path FROM live_calls
     WHERE COALESCE(keep_until, COALESCE(consent_at, created_at) + make_interval(days => $1)) < now()
       AND (video_path IS NOT NULL OR EXISTS (SELECT 1 FROM live_transcript t WHERE t.entry_id = live_calls.entry_id))`, [days])).rows;
  for (const row of expired) {
    if (row.video_path && blobReady()) await del(row.video_path);
    await db().query("DELETE FROM live_transcript WHERE entry_id=$1", [row.entry_id]);
    await db().query("UPDATE live_calls SET video_path=NULL WHERE entry_id=$1", [row.entry_id]);
    await clearWrapup(row.entry_id);
  }
  // After-call drafts (and Zane's edits to them) follow the call's keep date,
  // even when the transcript was already gone. The Test 1 answer and approval
  // times stay: they record what happened, not what was said.
  const drafts = (await db().query<{ entry_id: string }>(
    `SELECT w.entry_id FROM live_wrapups w JOIN live_calls c ON c.entry_id = w.entry_id
     WHERE w.drafts IS NOT NULL AND COALESCE(c.keep_until, COALESCE(c.consent_at, c.created_at) + make_interval(days => $1)) < now()`, [days])).rows;
  for (const row of drafts) await clearWrapup(row.entry_id);
  // Transcript lines with no call row (pasted before a call existed) follow the default.
  await db().query(`DELETE FROM live_transcript t WHERE t.created_at < now() - make_interval(days => $1)
    AND NOT EXISTS (SELECT 1 FROM live_calls c WHERE c.entry_id = t.entry_id AND c.keep_until > now())`, [days]);
  return expired.length;
}

export async function setRetention(entryId: string, op: "keep-12-months" | "default" | "marketing-ok" | "marketing-no", note: string) {
  if (op === "keep-12-months") await db().query("UPDATE live_calls SET keep_until=COALESCE(consent_at, now()) + interval '12 months', keep_note=$2 WHERE entry_id=$1", [entryId, note]);
  if (op === "default") await db().query("UPDATE live_calls SET keep_until=NULL, keep_note=NULL WHERE entry_id=$1", [entryId]);
  if (op === "marketing-ok") await db().query("UPDATE live_calls SET marketing_ok_at=now(), keep_note=COALESCE(NULLIF($2,''), keep_note) WHERE entry_id=$1", [entryId, note]);
  if (op === "marketing-no") await db().query("UPDATE live_calls SET marketing_ok_at=NULL WHERE entry_id=$1", [entryId]);
}

export async function videoStream(entryId: string) {
  const path = (await db().query<{ video_path: string | null }>("SELECT video_path FROM live_calls WHERE entry_id=$1", [entryId])).rows[0]?.video_path;
  if (!path || !blobReady()) return null;
  const result = await get(path, { access: "private" });
  return result?.statusCode === 200 ? result : null;
}

async function clearWrapup(entryId: string) {
  await db().query(`UPDATE live_wrapups SET drafts=NULL, updated_at=now(),
    approved = (SELECT COALESCE(jsonb_object_agg(k, jsonb_build_object('at', v->'at')), '{}'::jsonb) FROM jsonb_each(approved) AS a(k, v))
    WHERE entry_id=$1`, [entryId]);
}
