import { live } from "./config";

async function vc(path: string, init: { method?: string; body?: unknown; ok?: number[] } = {}) {
  const token = live.vercelToken();
  if (!token) throw new Error("LIVE_VERCEL_TOKEN is not set");
  const team = live.vercelTeamId();
  const url = `${live.vercelApi()}${path}${team ? `${path.includes("?") ? "&" : "?"}teamId=${encodeURIComponent(team)}` : ""}`;
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { Authorization: `Bearer ${token}`, ...(init.body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!(init.ok ?? [200, 201]).includes(res.status)) {
    throw Object.assign(new Error(`Vercel ${init.method ?? "GET"} ${path.split("?")[0]} answered ${res.status}`), { status: res.status });
  }
  return res.json().catch(() => null);
}

/**
 * A project for the client's demo screen. Not linked to Git on purpose: only
 * the build runner deploys, and only after the done-test passes.
 */
export async function ensureProject(name: string): Promise<{ id: string; orgId: string }> {
  let project = (await vc(`/v9/projects/${encodeURIComponent(name)}`, { ok: [200, 404] })) as { id?: string; accountId?: string } | null;
  if (!project?.id) {
    project = (await vc("/v11/projects", { method: "POST", body: { name, framework: null } })) as { id: string; accountId: string };
  }
  await vc(`/v10/projects/${project.id}/env?upsert=true`, {
    method: "POST",
    body: { key: "JOB_MODE", value: "shadow", type: "plain", target: ["production", "preview"] },
  });
  return { id: project.id!, orgId: live.vercelTeamId() || project.accountId! };
}

export async function projectExists(id: string) {
  const project = (await vc(`/v9/projects/${encodeURIComponent(id)}`, { ok: [200, 404] })) as { id?: string } | null;
  return Boolean(project?.id);
}
