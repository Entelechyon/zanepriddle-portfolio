// Approval queue. Anything a decision marks `needsHuman` waits here until a
// person approves or rejects it. Pure functions: store the items wherever the
// client's system keeps things (a table, a sheet, a CRM task).

import type { Decision, JobInput } from "../types.ts";

export type ApprovalStatus = "waiting" | "approved" | "rejected";

export type ApprovalItem = {
  id: string;
  input: JobInput;
  decision: Decision;
  status: ApprovalStatus;
  decidedBy?: string;
  decidedAt?: string;
  note?: string;
};

export function toQueue(items: { input: JobInput; decision: Decision }[]): ApprovalItem[] {
  return items
    .filter((item) => item.decision.needsHuman)
    .map((item) => ({ id: item.input.id, input: item.input, decision: item.decision, status: "waiting" }));
}

export function resolveItem(
  item: ApprovalItem,
  status: Exclude<ApprovalStatus, "waiting">,
  by: string,
  at: string,
  note?: string,
): ApprovalItem {
  if (item.status !== "waiting") throw new Error(`${item.id} was already ${item.status}`);
  if (!by.trim()) throw new Error("Say who decided");
  return { ...item, status, decidedBy: by, decidedAt: at, ...(note ? { note } : {}) };
}

export function waiting(queue: ApprovalItem[]): ApprovalItem[] {
  return queue.filter((item) => item.status === "waiting");
}
