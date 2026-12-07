// Formatting helpers. Money in ₹ with Indian grouping, dates always in IST.

const TZ = "Asia/Kolkata";

const inrFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function inr(amount: number): string {
  return inrFmt.format(amount);
}

/** 2550 -> "25.50" */
export function pts(points100: number): string {
  const sign = points100 < 0 ? "-" : "";
  const abs = Math.abs(points100);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Weight ×100 -> "25" or "33.33" */
export function weight(weight100: number): string {
  return weight100 % 100 === 0 ? String(weight100 / 100) : pts(weight100);
}

function fmt(opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...opts });
}

const dateFmt = fmt({ day: "numeric", month: "short", year: "numeric" });
const dateShortFmt = fmt({ day: "numeric", month: "short" });
const timeFmt = fmt({ hour: "numeric", minute: "2-digit", hour12: true });
const weekdayFmt = fmt({ weekday: "short" });
const dateTimeFmt = fmt({
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtDateShort = (iso: string) => dateShortFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso)).toUpperCase();
export const fmtWeekday = (iso: string) => weekdayFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => `${dateTimeFmt.format(new Date(iso)).replace(/am|pm/, (m) => m.toUpperCase())} IST`;

/** Calendar parts in IST, for grouping by day. */
export function istParts(iso: string) {
  const parts = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function istDayKey(iso: string): string {
  const { year, month, day } = istParts(iso);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** "2 h ago", "in 3 days" relative to a demo "now" (ms). */
export function relative(iso: string, nowMs: number): string {
  const diff = Date.parse(iso) - nowMs;
  const abs = Math.abs(diff);
  const m = Math.round(abs / 60_000);
  const h = Math.round(abs / 3_600_000);
  const d = Math.round(abs / 86_400_000);
  let s: string;
  if (m < 1) return "just now";
  if (m < 60) s = `${m} min`;
  else if (h < 24) s = `${h} h`;
  else if (d < 30) s = `${d} day${d === 1 ? "" : "s"}`;
  else return fmtDate(iso);
  return diff < 0 ? `${s} ago` : `in ${s}`;
}

export function initials(name: string): string {
  return name
    .replace(/^(Prof\.|Dr\.)\s*/, "")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function maskAccount(acc: string): string {
  if (acc.includes("@")) {
    const [u, d] = acc.split("@");
    return `${u.slice(0, 2)}••••@${d}`;
  }
  return `•••• ${acc.slice(-4)}`;
}

/** IST wall-clock parts for <input type="date"> / <input type="time"> prefill. */
export function istInput(iso: string): { date: string; time: string } {
  const parts = fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}
