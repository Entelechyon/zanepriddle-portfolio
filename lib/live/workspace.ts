import { db } from "../pipeline/db";
import { getEntry } from "../pipeline/store";
import { live } from "./config";
import { briefing, clientJson, host, jobSheetDraft, repoName, type WorkspaceSource } from "./docs";
import { generateFromTemplate, getFile, lastVerify, putFile, repoExists, secretNames, setSecret, setVariable, variables } from "./github";
import { notify } from "./notify";
import { readinessNotice, type Check } from "./readiness-core";
import { ensureProject, projectExists } from "./vercel";

export type Workspace = {
  entry_id: string; repo: string | null; vercel_project_id: string | null; preview_alias: string | null;
  call_at: Date | null; meeting_url: string | null; steps: Record<string, { ok: boolean; at: string; detail?: string }>;
  ready_at: Date | null; readiness: Check[] | null; readiness_at: Date | null;
};

export async function getWorkspace(entryId: string): Promise<Workspace | undefined> {
  return (await db().query<Workspace>("SELECT * FROM live_workspaces WHERE entry_id=$1", [entryId])).rows[0];
}

/** Records the call (from Cal.com or typed in by hand). Creates the row if needed. */
export async function setCall(entryId: string, callAt: string | null, meetingUrl: string | null, bookingUid?: string) {
  await db().query(
    `INSERT INTO live_workspaces (entry_id, call_at, meeting_url, booking_uid) VALUES ($1,$2,$3,$4)
     ON CONFLICT (entry_id) DO UPDATE SET call_at=COALESCE($2, live_workspaces.call_at),
       meeting_url=COALESCE($3, live_workspaces.meeting_url), booking_uid=COALESCE($4, live_workspaces.booking_uid), updated_at=now()`,
    [entryId, callAt, meetingUrl, bookingUid ?? null],
  );
}

async function step(entryId: string, name: string, work: () => Promise<string | void>) {
  try {
    const detail = (await work()) ?? "";
    await db().query(`UPDATE live_workspaces SET steps = steps || jsonb_build_object($2::text, jsonb_build_object('ok', true, 'at', now(), 'detail', $3::text)), updated_at=now() WHERE entry_id=$1`, [entryId, name, detail]);
    return true;
  } catch (error) {
    await db().query(`UPDATE live_workspaces SET steps = steps || jsonb_build_object($2::text, jsonb_build_object('ok', false, 'at', now(), 'detail', $3::text)), updated_at=now() WHERE entry_id=$1`, [entryId, name, String(error).slice(0, 500)]);
    return false;
  }
}

export async function source(entryId: string, callAt: Date | null): Promise<WorkspaceSource> {
  const entry = await getEntry(entryId);
  if (!entry) throw new Error("No such entry");
  return {
    id: entry.id, website: entry.request.website, sell: entry.request.sell, task: entry.request.task, source: entry.request.source,
    triageFit: entry.triage_fit, firstFix: entry.review_finding ?? entry.triage_first_fix, questionnaire: entry.questionnaire,
    improvements: entry.review_improvements ?? entry.triage_improvements,
    oneWeek: entry.review_friday ?? entry.triage_one_week,
    callAt: callAt ? callAt.toISOString() : null,
  };
}

async function waitForContent(repo: string) {
  // Generating from a template finishes a few seconds after GitHub answers.
  for (let i = 0; i < 20; i++) {
    if (await getFile(repo, "docs/JOB_SHEET.md")) return;
    await new Promise((r) => setTimeout(r, 1_500));
  }
  throw new Error("The new repo has no starter files yet; run Make workspace again in a minute");
}

/**
 * Makes or repairs the client's workspace. Every step is safe to repeat, so
 * the Make workspace button simply runs this again.
 */
export async function provision(entryId: string) {
  if (!live.enabled()) throw new Error("Live-call workspaces are switched off (LIVE_CALL_MODE)");
  await setCall(entryId, null, null);
  let ws = (await getWorkspace(entryId))!;
  const src = await source(entryId, ws.call_at);
  const name = repoName(src);

  const repoOk = await step(entryId, "repo", async () => {
    const repo = ws.repo ?? await generateFromTemplate(name);
    await db().query("UPDATE live_workspaces SET repo=$2 WHERE entry_id=$1", [entryId, repo]);
    await waitForContent(repo);
    return repo;
  });
  ws = (await getWorkspace(entryId))!;

  await step(entryId, "vercel", async () => {
    const project = await ensureProject(name);
    const alias = ws.preview_alias ?? `${name}-demo.vercel.app`;
    await db().query("UPDATE live_workspaces SET vercel_project_id=$2, preview_alias=$3 WHERE entry_id=$1", [entryId, project.id, alias]);
    if (ws.repo) {
      await setVariable(ws.repo, "VERCEL_ORG_ID", project.orgId);
      await setVariable(ws.repo, "VERCEL_PROJECT_ID", project.id);
      await setVariable(ws.repo, "PREVIEW_ALIAS", alias);
    }
    return alias;
  });

  if (repoOk && ws.repo) {
    const repo = ws.repo;
    await step(entryId, "secrets", async () => {
      const wanted: [string, string][] = [
        ["CLAUDE_CODE_OAUTH_TOKEN", live.claudeOauthToken()],
        ["ANTHROPIC_API_KEY", live.anthropicKey()],
        ["VERCEL_TOKEN", live.vercelToken()],
        ["LIVE_CALLBACK_SECRET", live.callbackSecret() ?? ""],
      ];
      for (const [key, value] of wanted) if (value) await setSecret(repo, key, value);
      await setVariable(repo, "LIVE_CALLBACK_URL", `${live.siteOrigin()}/api/live/build-callback`);
      const missing = wanted.filter(([key, value]) => !value && key !== "CLAUDE_CODE_OAUTH_TOKEN").map(([key]) => key);
      if (missing.length) throw new Error(`Not set on the site, so not copied: ${missing.join(", ")}`);
      return live.claudeOauthToken() ? "subscription token and API key fallback" : "API key only (no subscription token set)";
    });
    await step(entryId, "docs", async () => {
      const sheet = await getFile(repo, "docs/JOB_SHEET.md");
      await putFile(repo, "docs/BRIEFING.md", briefing(src), "Add the research briefing");
      // Only fill the job sheet while it's still the blank template: never overwrite a confirmed one.
      if (sheet && !sheet.text.startsWith("<!-- DRAFT") && sheet.text.includes("**Client:**\n")) {
        await putFile(repo, "docs/JOB_SHEET.md", jobSheetDraft(src, sheet.text), "Draft the job sheet from the enquiry");
      }
      await putFile(repo, "client.json", clientJson(src, `${live.siteOrigin()}/admin/pipeline`), "Fill in client.json");
      return "briefing, job sheet draft, client.json";
    });
  }

  ws = (await getWorkspace(entryId))!;
  const allOk = ["repo", "vercel", "secrets", "docs"].every((k) => ws.steps[k]?.ok);
  await db().query("UPDATE live_workspaces SET ready_at=CASE WHEN $2 THEN COALESCE(ready_at, now()) ELSE NULL END WHERE entry_id=$1", [entryId, allOk]);
  if (!allOk) {
    const failed = Object.entries(ws.steps).filter(([, s]) => !s.ok).map(([k, s]) => `${k}: ${s.detail}`);
    await notify({ title: `${host(src.website)}: workspace not finished`, message: `${failed.join("\n")}\nOpen the pipeline and press Make workspace to retry.`, click: `${live.siteOrigin()}/admin/pipeline#${entryId}`, priority: "high" });
  }
  return ws;
}

async function check(name: string, test: () => Promise<string>): Promise<Check> {
  try {
    return { name, ok: true, detail: await test() };
  } catch (error) {
    return { name, ok: false, detail: String(error instanceof Error ? error.message : error).slice(0, 300) };
  }
}

/** The pre-call readiness check: everything the call depends on, checked for real. */
export async function readiness(entryId: string, push = true): Promise<Check[]> {
  const ws = await getWorkspace(entryId);
  const entry = await getEntry(entryId);
  if (!ws || !entry) throw new Error("No workspace for this entry yet");
  const repo = ws.repo;
  const checks: Check[] = [
    await check("Workspace repo", async () => {
      if (!repo || !(await repoExists(repo))) throw new Error("missing: press Make workspace");
      if (!(await getFile(repo, "docs/BRIEFING.md"))) throw new Error("no research briefing");
      return repo;
    }),
    await check("Starter checks pass in the repo", async () => {
      const run = repo ? await lastVerify(repo) : null;
      if (!run) throw new Error("no Verify run on main yet");
      if (run.conclusion !== "success") throw new Error(`last Verify run: ${run.conclusion ?? "still running"}`);
      return run.url;
    }),
    await check("Build secrets and settings", async () => {
      if (!repo) throw new Error("no repo");
      const names = await secretNames(repo);
      const missing = ["ANTHROPIC_API_KEY", "VERCEL_TOKEN", "LIVE_CALLBACK_SECRET"].filter((n) => !names.includes(n));
      const vars = await variables(repo);
      const missingVars = ["VERCEL_ORG_ID", "VERCEL_PROJECT_ID", "PREVIEW_ALIAS", "LIVE_CALLBACK_URL"].filter((n) => !vars[n]);
      if (missing.length || missingVars.length) throw new Error(`missing ${[...missing, ...missingVars].join(", ")}`);
      return names.includes("CLAUDE_CODE_OAUTH_TOKEN") ? "subscription and API key" : "API key only";
    }),
    await check("Vercel project", async () => {
      if (!ws.vercel_project_id || !(await projectExists(ws.vercel_project_id))) throw new Error("missing: press Make workspace");
      return ws.preview_alias ?? "";
    }),
    await check("Claude API key works", async () => {
      const key = live.anthropicKey();
      if (!key) throw new Error("no API key on the site");
      const res = await fetch(`${live.anthropicApi()}/v1/models?limit=1`, { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`Anthropic answered ${res.status}`);
      return "valid";
    }),
    await check("Call time and meeting link", async () => {
      if (!ws.call_at) throw new Error("no call time");
      if (!ws.meeting_url) throw new Error("no meeting link: add it on the pipeline page");
      return ws.call_at.toISOString();
    }),
  ];
  await db().query("UPDATE live_workspaces SET readiness=$2, readiness_at=now(), updated_at=now() WHERE entry_id=$1", [entryId, JSON.stringify(checks)]);
  if (push) {
    await notify(readinessNotice(host(entry.request.website) || "Client", ws.call_at?.toISOString() ?? null, checks, `${live.siteOrigin()}/admin/pipeline#${entryId}`));
  }
  return checks;
}

/** Calls starting in the next 20 to 50 minutes that haven't been checked in the last hour. */
export async function dueForReadiness(): Promise<string[]> {
  const { rows } = await db().query<{ entry_id: string }>(
    `SELECT entry_id FROM live_workspaces
     WHERE call_at BETWEEN now() + interval '20 minutes' AND now() + interval '50 minutes'
       AND (readiness_at IS NULL OR readiness_at < now() - interval '1 hour')`,
  );
  return rows.map((r) => r.entry_id);
}

export async function entryByEmail(email: string): Promise<string | null> {
  const { rows } = await db().query<{ id: string }>(
    `SELECT id FROM teardown_entries WHERE lower(request->>'email') = lower($1)
       AND status IN ('Teardown sent','Call booked') ORDER BY created_at DESC LIMIT 1`,
    [email],
  );
  return rows[0]?.id ?? null;
}

export async function listWorkspaces(): Promise<Workspace[]> {
  try {
    return (await db().query<Workspace>("SELECT * FROM live_workspaces")).rows;
  } catch {
    return []; // migration 005 not run yet: the rest of the page still works
  }
}
