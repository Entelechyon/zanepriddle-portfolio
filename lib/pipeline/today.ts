/**
 * Zane's "Today" summary of the pipeline, for his phone widget.
 * It is read without a login, so it carries no names, emails, websites or
 * anything a client wrote: only counts, dates, call times and the standard
 * next-action text. Each item has the entry id so the widget can open
 * /admin/pipeline#<id>, which still needs the admin login.
 */
export type TodayKind = "call" | "overdue" | "new" | "review";
export type TodayItem = { id: string; kind: TodayKind; next: string; due: string | null; callAt: string | null; receivedAt: string };
export type TodaySource = {
  id: string; status: string; next_action: string; due_date: string | null;
  created_at: Date; contact_stopped_at: Date | null; call_at: Date | null;
};
export type Today = {
  date: string; timeZone: string; generatedAt: string;
  counts: Record<TodayKind, number>;
  nextCall: string | null;
  items: TodayItem[];
};

const finished = new Set(["Declined", "Closed"]);
const order: TodayKind[] = ["call", "overdue", "new", "review"];

/** The calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(at: Date, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(at);
  const get = (t: string) => p.find((x) => x.type === t)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
const plusDays = (ymd: string, days: number) => new Date(Date.parse(ymd + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);

/**
 * One kind per entry, most urgent first: a call today, then overdue, then a
 * new request to decide, then a review (teardown video) due in the next 7 days.
 */
export function buildToday(rows: TodaySource[], now: Date, timeZone: string, max = 30): Today {
  const date = localDate(now, timeZone);
  const weekAhead = plusDays(date, 7);
  const items: TodayItem[] = [];
  let nextCall: Date | null = null;
  for (const r of rows) {
    if (finished.has(r.status) || r.contact_stopped_at) continue;
    if (r.call_at && r.call_at.valueOf() > now.valueOf() - 2 * 3_600_000 && (!nextCall || r.call_at < nextCall)) nextCall = r.call_at;
    const kind: TodayKind | null =
      r.call_at && localDate(r.call_at, timeZone) === date ? "call"
      : r.due_date && r.due_date < date ? "overdue"
      : r.status === "New" ? "new"
      : r.status === "Teardown queued" && r.due_date && r.due_date <= weekAhead ? "review"
      : null;
    if (!kind) continue;
    items.push({
      id: r.id, kind, next: r.next_action, due: r.due_date,
      callAt: r.call_at?.toISOString() ?? null, receivedAt: r.created_at.toISOString(),
    });
  }
  const sortKey = (i: TodayItem) => i.callAt ?? i.due ?? i.receivedAt;
  items.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || sortKey(a).localeCompare(sortKey(b)));
  const counts = { call: 0, overdue: 0, new: 0, review: 0 };
  for (const i of items) counts[i.kind]++;
  return {
    date, timeZone, generatedAt: now.toISOString(), counts,
    nextCall: nextCall?.toISOString() ?? null, items: items.slice(0, max),
  };
}
