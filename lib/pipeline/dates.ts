import { pipeline } from "./config";

export const dayMs = 86_400_000;
export const dateString = (d: Date) => d.toISOString().slice(0, 10);
export const plusDays = (ymd: string, days: number) =>
  dateString(new Date(Date.parse(ymd + "T00:00:00Z") + days * dayMs));
export const dateLabel = (ymd: string) => new Intl.DateTimeFormat("en-AU", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
}).format(new Date(ymd + "T00:00:00Z"));

export function today(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: pipeline.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return [get("year"), get("month"), get("day")].join("-");
}

export function nextMonday(now = new Date()) {
  const date = today(now);
  const d = new Date(date + "T00:00:00Z").getUTCDay();
  return plusDays(date, ((8 - d) % 7) || 7);
}

// Victorian and national holidays carried over from the existing intake email.
const PUBLIC_HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-01-26", "2027-03-08", "2027-03-26", "2027-03-29",
  "2027-06-14", "2027-11-02", "2027-12-27", "2027-12-28",
]);

export function addBusinessDays(start: string, count: number) {
  let date = start;
  let added = 0;
  while (added < count) {
    date = plusDays(date, 1);
    const day = new Date(date + "T00:00:00Z").getUTCDay();
    if (day !== 0 && day !== 6 && !PUBLIC_HOLIDAYS.has(date)) added++;
  }
  return date;
}

export function replyDue(now = new Date()) {
  return addBusinessDays(today(now), 2);
}
