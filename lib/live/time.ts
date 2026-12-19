// Melbourne wall-clock time <-> instants, for the call time typed on the
// pipeline page. Pure.
const zone = "Australia/Melbourne";

function wallClock(instant: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-AU", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(instant).map((p) => [p.type, p.value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
}

/** "2027-01-12T10:30" in Melbourne time -> ISO instant, or null if it isn't a valid time. */
export function melbourneToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const target = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(target)) return null;
  let guess = target;
  for (let i = 0; i < 3; i++) guess += target - wallClock(new Date(guess));
  return wallClock(new Date(guess)) === target ? new Date(guess).toISOString() : null;
}

/** Instant -> "2027-01-12T10:30" for a datetime-local input. */
export function isoToMelbourne(instant: Date): string {
  return new Date(wallClock(instant)).toISOString().slice(0, 16);
}

export function melbourneLabel(instant: Date): string {
  return instant.toLocaleString("en-AU", { timeZone: zone, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
