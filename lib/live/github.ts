import sodium from "libsodium-wrappers";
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

const repoPattern = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export class GitHubError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function gh(path: string, init: { method?: string; body?: unknown; ok?: number[] } = {}) {
  const token = live.githubToken();
  if (!token) throw new Error("LIVE_GITHUB_TOKEN is not set");
  const res = await fetch(`${live.githubApi()}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!(init.ok ?? [200, 201, 204]).includes(res.status)) {
    throw new GitHubError(res.status, `GitHub ${init.method ?? "GET"} ${path.split("?")[0]} answered ${res.status}`);
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}

// Starts the client repo's Build workflow (repository_dispatch, type "build").
export async function dispatchBuild(repo: string, payload: BuildPayload) {
  if (!repoPattern.test(repo)) throw new Error("Bad repo name");
  await gh(`/repos/${repo}/dispatches`, {
    method: "POST",
    body: { event_type: "build", client_payload: { ...payload, note: payload.note.slice(0, 8000) } },
    ok: [204],
  });
}

/** Makes a private repo from the starter template. Adopts it if it already exists. */
export async function generateFromTemplate(name: string): Promise<string> {
  const full = `${live.repoOwner()}/${name}`;
  try {
    await gh(`/repos/${live.starterRepo()}/generate`, {
      method: "POST",
      body: { owner: live.repoOwner(), name, private: true, include_all_branches: false, description: "Built-In Growth client workspace" },
      ok: [201],
    });
  } catch (error) {
    if (!(error instanceof GitHubError && error.status === 422 && await repoExists(full))) throw error;
  }
  return full;
}

export async function repoExists(repo: string) {
  try {
    await gh(`/repos/${repo}`);
    return true;
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return false;
    throw error;
  }
}

export async function getFile(repo: string, path: string): Promise<{ text: string; sha: string } | null> {
  try {
    const file = (await gh(`/repos/${repo}/contents/${path}`)) as { content: string; sha: string };
    return { text: Buffer.from(file.content, "base64").toString("utf8"), sha: file.sha };
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null;
    throw error;
  }
}

export async function putFile(repo: string, path: string, text: string, message: string) {
  const existing = await getFile(repo, path);
  if (existing?.text === text) return;
  await gh(`/repos/${repo}/contents/${path}`, {
    method: "PUT",
    body: { message, content: Buffer.from(text).toString("base64"), ...(existing ? { sha: existing.sha } : {}) },
  });
}

/** Actions secrets must be sealed with the repo's public key before upload. */
export async function setSecret(repo: string, name: string, value: string) {
  await sodium.ready;
  const key = (await gh(`/repos/${repo}/actions/secrets/public-key`)) as { key: string; key_id: string };
  const sealed = sodium.crypto_box_seal(sodium.from_string(value), sodium.from_base64(key.key, sodium.base64_variants.ORIGINAL));
  await gh(`/repos/${repo}/actions/secrets/${name}`, {
    method: "PUT",
    body: { encrypted_value: sodium.to_base64(sealed, sodium.base64_variants.ORIGINAL), key_id: key.key_id },
  });
}

export async function secretNames(repo: string): Promise<string[]> {
  const list = (await gh(`/repos/${repo}/actions/secrets?per_page=100`)) as { secrets: { name: string }[] };
  return list.secrets.map((s) => s.name);
}

export async function setVariable(repo: string, name: string, value: string) {
  try {
    await gh(`/repos/${repo}/actions/variables/${name}`, { method: "PATCH", body: { name, value } });
  } catch (error) {
    if (!(error instanceof GitHubError && error.status === 404)) throw error;
    await gh(`/repos/${repo}/actions/variables`, { method: "POST", body: { name, value } });
  }
}

export async function variables(repo: string): Promise<Record<string, string>> {
  const list = (await gh(`/repos/${repo}/actions/variables?per_page=100`)) as { variables: { name: string; value: string }[] };
  return Object.fromEntries(list.variables.map((v) => [v.name, v.value]));
}

/** The newest Verify run on main: did the starter pass in this repo? */
export async function lastVerify(repo: string): Promise<{ conclusion: string | null; url: string } | null> {
  const runs = (await gh(`/repos/${repo}/actions/workflows/verify.yml/runs?branch=main&per_page=1`)) as {
    workflow_runs: { conclusion: string | null; html_url: string }[];
  };
  const run = runs.workflow_runs[0];
  return run ? { conclusion: run.conclusion, url: run.html_url } : null;
}
