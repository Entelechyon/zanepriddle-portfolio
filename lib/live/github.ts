import { live } from "./config";

export type BuildPayload = {
  build_id: string;
  scope_version: number;
  frozen_sha: string;
  cases_sha256: string;
  start_ref: string;
  attempt: number;
  note: string;
};

// Starts the client repo's Build workflow (repository_dispatch, type "build").
// The token needs Contents: write on that repo only (a fine-grained token).
export async function dispatchBuild(repo: string, payload: BuildPayload) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error("Bad repo name");
  const token = live.githubToken();
  if (!token) throw new Error("LIVE_GITHUB_TOKEN is not set");
  const res = await fetch(`${live.githubApi()}/repos/${repo}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ event_type: "build", client_payload: { ...payload, note: payload.note.slice(0, 8000) } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status !== 204) throw new Error(`GitHub dispatch answered ${res.status}`);
}
