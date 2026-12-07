// Fixed demo clock. The prototype always "lives" at 7 Dec 2026, 18:00 IST so that
// "Live now", "next 7 days", overdue badges and countdowns look right on any real date.
// Each store action advances the clock by a couple of minutes (see store `tick`), so
// newly created items get distinct, sensible timestamps.

export const DEMO_NOW_ISO = "2026-12-07T12:30:00.000Z"; // 18:00 IST
export const DEMO_NOW_MS = Date.parse(DEMO_NOW_ISO);

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const TICK_MS = 2 * MINUTE;

/** Demo "now" for a given store tick count. */
export function demoNow(tick = 0): number {
  return DEMO_NOW_MS + tick * TICK_MS;
}

/** ISO offset from the base demo time, used by fixtures. e.g. at(-2, 10) = 2 days ago, 10:00 IST-ish offset. */
export function daysFromNow(days: number, hours = 0): string {
  return new Date(DEMO_NOW_MS + days * DAY + hours * HOUR).toISOString();
}

/** Build an ISO string from an IST wall-clock time. */
export function ist(date: string, time = "00:00"): string {
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}
