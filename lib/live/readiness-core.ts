// Turns readiness check results into the list on the admin page and the
// message on Zane's phone. Pure.
import type { Notice } from "./flow";

export type Check = { name: string; ok: boolean; detail: string };

export function readinessNotice(client: string, callAt: string | null, checks: Check[], link?: string): Notice {
  const bad = checks.filter((c) => !c.ok);
  const when = callAt ? new Date(callAt).toLocaleString("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", hour: "numeric", minute: "2-digit" }) : "call time not set";
  const lines = checks.map((c) => `${c.ok ? "OK" : "NOT READY"}  ${c.name}${c.ok ? "" : `: ${c.detail}`}`);
  return {
    title: bad.length ? `${client}: ${bad.length} not ready (${when})` : `${client}: all ready (${when})`,
    message: lines.join("\n"),
    click: link,
    priority: bad.length ? "high" : "default",
  };
}
