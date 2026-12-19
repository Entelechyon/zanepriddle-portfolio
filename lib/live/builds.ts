import { randomUUID } from "node:crypto";
import { db, transaction } from "../pipeline/db";
import { live } from "./config";
import { afterReport, type Report, type StoredBuild } from "./flow";
import { dispatchBuild } from "./github";
import { notify } from "./notify";

export type StartBuild = {
  entryId: string | null;
  repo: string;
  scopeVersion: number;
  frozenSha: string;
  casesSha256: string;
  /** For an approved change: what Zane approved. Empty for the first build. */
  note?: string;
};

// Confirm & Build, or Approve on a proposed change. Records the build, then
// asks the client repo to run it. The frozen commit and the cases' hash travel
// with every attempt, so the verifier always judges against the agreed scope.
export async function startBuild(start: StartBuild) {
  if (!live.enabled()) throw new Error("Live-call builds are switched off (LIVE_CALL_MODE)");
  const id = randomUUID();
  const note = (start.note ?? "").slice(0, 8000);
  await db().query(
    `INSERT INTO live_builds (id, entry_id, repo, scope_version, frozen_sha, cases_sha256, start_ref, note)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, start.entryId, start.repo, start.scopeVersion, start.frozenSha, start.casesSha256, start.frozenSha, note],
  );
  try {
    await dispatchBuild(start.repo, {
      build_id: id, scope_version: start.scopeVersion, frozen_sha: start.frozenSha,
      cases_sha256: start.casesSha256, start_ref: start.frozenSha, attempt: 1, note,
    });
  } catch (error) {
    await db().query(`UPDATE live_builds SET status='build-error', log=$2, updated_at=now() WHERE id=$1`, [id, String(error)]);
    throw error;
  }
  return id;
}

// The build runner's report for one attempt. Idempotent: a repeated or stale
// report is ignored.
export async function recordReport(report: Report) {
  const result = await transaction(async (client) => {
    const found = await client.query(
      `SELECT id, attempt, status, start_ref, scope_version, repo, frozen_sha, cases_sha256
       FROM live_builds WHERE id=$1 FOR UPDATE`,
      [report.build_id],
    );
    const build = found.rows[0] as (StoredBuild & { repo: string; frozen_sha: string; cases_sha256: string }) | undefined;
    if (!build) return { step: { kind: "ignore" as const, reason: "unknown build" }, build };
    const step = afterReport(build, report);
    if (step.kind === "ignore") return { step, build };
    await client.query(
      `UPDATE live_builds SET status=$2, summary=$3, log=$4, tampered=$5, branch=NULLIF($6,''), sha=NULLIF($7,''),
         preview_url=COALESCE(NULLIF($8,''), preview_url), pinned_url=COALESCE(NULLIF($9,''), pinned_url),
         run_url=NULLIF($10,''), updated_at=now(),
         finished_at=CASE WHEN $2 IN ('passed','deploy-error','gave-up') THEN now() ELSE NULL END
       WHERE id=$1`,
      [build.id, step.status, report.summary, report.log, report.tampered, report.branch, report.sha,
        report.preview_url, report.pinned_url, report.run_url],
    );
    if (step.retry) {
      await client.query(
        `UPDATE live_builds SET attempt=$2, status='running', start_ref=$3, updated_at=now() WHERE id=$1`,
        [build.id, step.retry.attempt, step.retry.startRef],
      );
    }
    return { step, build };
  });

  const { step, build } = result;
  if (step.kind === "record" && step.retry && build) {
    try {
      await dispatchBuild(build.repo, {
        build_id: build.id, scope_version: build.scope_version, frozen_sha: build.frozen_sha,
        cases_sha256: build.cases_sha256, start_ref: step.retry.startRef, attempt: step.retry.attempt, note: step.retry.note,
      });
    } catch (error) {
      await db().query(`UPDATE live_builds SET status='gave-up', finished_at=now(), updated_at=now() WHERE id=$1`, [build.id]);
      await notify({ title: "Repair couldn't start", message: `${String(error)}. Use the local build. The last verified preview stays up.`, priority: "high" });
    }
  }
  if (step.kind === "record" && step.notice) await notify(step.notice);
  return step;
}

export async function latestBuilds(entryId: string, limit = 5) {
  const { rows } = await db().query(
    `SELECT id, scope_version, attempt, status, summary, tampered, preview_url, pinned_url, run_url, created_at, finished_at
     FROM live_builds WHERE entry_id=$1 ORDER BY created_at DESC LIMIT $2`,
    [entryId, limit],
  );
  return rows;
}
