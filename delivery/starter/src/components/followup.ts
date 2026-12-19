// Follow-up scheduler. Works in business days on plain YYYY-MM-DD dates, so
// it gives the same answer on any server in any time zone. Pass the client's
// public holidays when they matter.

export type FollowUpPlan = {
  /** Business days after the first send for each follow-up, e.g. [2, 5, 10]. */
  afterBusinessDays: number[];
};

export type FollowUpState = {
  /** The day the quote (or first message) went out, YYYY-MM-DD or an ISO date-time. */
  sentOn: string;
  /** How many follow-ups have already gone out. */
  followUpsSent: number;
  /** Stop for good: they replied, decided, or asked us to stop. */
  stopped?: boolean;
  holidays?: string[];
};

export type NextFollowUp = { on: string; number: number } | null;

const DAY = 86_400_000;

function toDay(value: string): number {
  const iso = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error(`Not a date: ${value}`);
  return Date.parse(`${iso}T00:00:00Z`) / DAY;
}

function fromDay(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

export function isBusinessDay(date: string, holidays: string[] = []): boolean {
  const weekday = new Date(toDay(date) * DAY).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.includes(date.slice(0, 10));
}

export function addBusinessDays(start: string, days: number, holidays: string[] = []): string {
  let day = toDay(start);
  let left = days;
  while (left > 0) {
    day += 1;
    if (isBusinessDay(fromDay(day), holidays)) left -= 1;
  }
  return fromDay(day);
}

export function nextFollowUp(state: FollowUpState, plan: FollowUpPlan): NextFollowUp {
  if (state.stopped) return null;
  const offset = plan.afterBusinessDays[state.followUpsSent];
  if (offset === undefined) return null;
  return { on: addBusinessDays(state.sentOn, offset, state.holidays), number: state.followUpsSent + 1 };
}

/** True when the follow-up is due on or before `today`. */
export function isDue(next: NextFollowUp, today: string): boolean {
  return next !== null && toDay(next.on) <= toDay(today);
}
