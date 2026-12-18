// Working-day maths in Zane's time zone (Melbourne), shared by the form emails and the pipeline.

export const TIME_ZONE = "Australia/Melbourne";

// Victorian and national public holidays (Business Victoria lists). Update each year.
// The 2027 AFL Grand Final Friday isn't set yet: add it once announced.
export const PUBLIC_HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-01-26", "2027-03-08", "2027-03-26", "2027-03-29",
  "2027-06-14", "2027-11-02", "2027-12-27", "2027-12-28",
]);

/** Today's date in Melbourne, as a UTC-midnight Date (only the calendar date matters). */
export function melbourneToday(now = new Date()) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isWorkingDay(date: Date) {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6 && !PUBLIC_HOLIDAYS.has(isoDate(date));
}

/** The date `days` working days after `from`, skipping weekends and public holidays. */
export function addWorkingDays(days: number, from = melbourneToday()) {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isWorkingDay(date)) added++;
  }
  return date;
}

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** e.g. "Monday 21 December" */
export function longDate(date: Date | string) {
  const d = typeof date === "string" ? new Date(`${date}T00:00:00Z`) : date;
  return new Intl.DateTimeFormat("en-AU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(d);
}

/** The Monday of the week after `from`. */
export function nextMonday(from = melbourneToday()) {
  const date = new Date(from);
  const toMonday = ((8 - date.getUTCDay()) % 7) || 7;
  date.setUTCDate(date.getUTCDate() + toMonday);
  return date;
}

export function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}
