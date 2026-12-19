// What happens after the build runner reports back. Pure, so it's tested
// without a database or GitHub: given the build as stored and the report,
// decide what to record, whether to try again, and what to tell Zane.

import { createHmac, timingSafeEqual } from "node:crypto";

export const maxAttempts = 3;
const finished = new Set(["passed", "deploy-error", "gave-up"]);

export type StoredBuild = {
  id: string;
  attempt: number;
  status: string;
  start_ref: string;
  scope_version: number;
};

export type Report = {
  build_id: string;
  attempt: number;
  status: "passed" | "failed" | "build-error" | "deploy-error";
  summary: string;
  log: string;
  tampered: string;
  branch: string;
  sha: string;
  preview_url: string;
  pinned_url: string;
  run_url: string;
};

export type Notice = { title: string; message: string; click?: string; priority: "default" | "high" };

export type Step =
  | { kind: "ignore"; reason: string }
  | {
      kind: "record";
      status: "passed" | "failed" | "deploy-error" | "gave-up";
      retry?: { attempt: number; startRef: string; note: string };
      notice?: Notice;
    };

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const url = (value: unknown) => {
  const s = text(value, 500);
  return /^https:\/\/[^\s]+$/.test(s) ? s : "";
};

export function parseReport(body: unknown): Report | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const statuses = ["passed", "failed", "build-error", "deploy-error"];
  if (typeof b.build_id !== "string" || !/^[0-9a-f-]{36}$/.test(b.build_id)) return null;
  if (typeof b.attempt !== "number" || !Number.isInteger(b.attempt) || b.attempt < 1 || b.attempt > maxAttempts) return null;
  if (typeof b.status !== "string" || !statuses.includes(b.status)) return null;
  const branch = text(b.branch, 200);
  if (branch && !/^build\/[0-9a-f-]{36}-\d$/.test(branch)) return null;
  const sha = text(b.sha, 40);
  if (sha && !/^[0-9a-f]{40}$/.test(sha)) return null;
  return {
    build_id: b.build_id,
    attempt: b.attempt,
    status: b.status as Report["status"],
    summary: text(b.summary, 300),
    log: text(b.log, 8000),
    tampered: text(b.tampered, 1000),
    branch,
    sha,
    preview_url: url(b.preview_url),
    pinned_url: url(b.pinned_url),
    run_url: url(b.run_url),
  };
}

export function signatureOk(body: string, signature: string | null, secret: string | undefined): boolean {
  if (!secret || Buffer.byteLength(secret) < 32 || !signature || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function afterReport(build: StoredBuild, report: Report): Step {
  if (report.attempt !== build.attempt) return { kind: "ignore", reason: `report for attempt ${report.attempt}, build is on ${build.attempt}` };
  if (finished.has(build.status) || build.status === "failed") return { kind: "ignore", reason: `already recorded as ${build.status}` };

  const tamper = report.tampered ? ` It tried to change protected files (put back): ${report.tampered}.` : "";

  if (report.status === "passed") {
    return {
      kind: "record",
      status: "passed",
      notice: {
        title: "Prototype ready",
        message: `${report.summary || "Agreed examples pass."} Shadow mode. No customer messages sent.${tamper}`,
        click: report.pinned_url || report.preview_url || report.run_url || undefined,
        priority: "high",
      },
    };
  }
  if (report.status === "deploy-error") {
    return {
      kind: "record",
      status: "deploy-error",
      notice: {
        title: "Build passed, preview didn't deploy",
        message: `${report.summary || "The done-test passed."} Show the last pinned preview, or run the local build.${tamper}`,
        click: report.run_url || undefined,
        priority: "high",
      },
    };
  }
  if (report.attempt < maxAttempts) {
    return {
      kind: "record",
      status: "failed",
      retry: {
        attempt: report.attempt + 1,
        // Carry on from this attempt's code when it got pushed; otherwise start again.
        startRef: report.branch || build.start_ref,
        note: (report.status === "build-error" ? "The build itself stopped before finishing (time limit or error). " : "") + report.log.slice(-6000),
      },
    };
  }
  return {
    kind: "record",
    status: "gave-up",
    notice: {
      title: `Build still failing after ${maxAttempts} attempts`,
      message: `${report.summary || "The done-test isn't passing."} The last verified preview stays up.${tamper}`,
      click: report.run_url || undefined,
      priority: "high",
    },
  };
}
