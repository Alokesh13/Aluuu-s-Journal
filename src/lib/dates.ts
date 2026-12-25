import type { DayKey, LocalTime, MonthKey, WeekStart } from "./types";

const DAY_MS = 86_400_000;

/** The interface is in English, so only English locales shape dates and grouping. */
export const LOCALE: string = (() => {
  const lang = typeof navigator === "undefined" ? "" : navigator.language;
  return /^en\b/i.test(lang) ? lang : "en-GB";
})();

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Today, and now, in the trader's own zone. Every key the app reasons about is
 * a calendar date in that zone, so "today" and "the New York session" mean what
 * they mean to the person trading.
 */
const zoneParts = (timeZone: string, now: Date) => {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, string> = {};
  for (const p of f.formatToParts(now)) if (p.type !== "literal") parts[p.type] = p.value;
  return parts;
};

export function zonedKey(now: Date, timeZone: string): DayKey {
  const p = zoneParts(timeZone, now);
  return `${p.year}-${p.month}-${p.day}`;
}

export function zonedTime(now: Date, timeZone: string): LocalTime {
  const p = zoneParts(timeZone, now);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function toKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toLocalTime(d: Date): LocalTime {
  return `${toKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Day arithmetic runs in UTC so daylight-saving changes can never skip a day.
function utc(key: DayKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(d: Date): DayKey {
  return d.toISOString().slice(0, 10);
}

export function isDayKey(v: string | null | undefined): v is DayKey {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = utc(v);
  return !Number.isNaN(d.getTime()) && fromUtc(d) === v;
}

export function isMonthKey(v: string | null | undefined): v is MonthKey {
  return !!v && isDayKey(`${v}-01`);
}

export const addDays = (key: DayKey, n: number): DayKey =>
  fromUtc(new Date(utc(key).getTime() + n * DAY_MS));

export const daysBetween = (a: DayKey, b: DayKey): number =>
  Math.round((utc(b).getTime() - utc(a).getTime()) / DAY_MS);

export const weekday = (key: DayKey): number => utc(key).getUTCDay();

export const isWeekend = (key: DayKey): boolean => {
  const w = weekday(key);
  return w === 0 || w === 6;
};

export const startOfWeek = (key: DayKey, weekStart: WeekStart): DayKey =>
  addDays(key, -((weekday(key) - weekStart + 7) % 7));

export const monthOf = (key: DayKey): MonthKey => key.slice(0, 7);
export const monthStart = (month: MonthKey): DayKey => `${month}-01`;

export function addMonths(month: MonthKey, n: number): MonthKey {
  const [y, m] = month.split("-").map(Number);
  return fromUtc(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
}

export const monthEnd = (month: MonthKey): DayKey => addDays(monthStart(addMonths(month, 1)), -1);

/** Weeks covering a month. Slots outside the month are null. */
export function monthWeeks(month: MonthKey, weekStart: WeekStart): (DayKey | null)[][] {
  const last = monthEnd(month);
  const weeks: (DayKey | null)[][] = [];
  for (let d = startOfWeek(monthStart(month), weekStart); d <= last; d = addDays(d, 7)) {
    weeks.push(
      Array.from({ length: 7 }, (_, i) => {
        const day = addDays(d, i);
        return monthOf(day) === month ? day : null;
      }),
    );
  }
  return weeks;
}

const make = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", ...opts });

const F = {
  dayMonth: make({ day: "numeric", month: "short" }),
  dayMonthYear: make({ day: "numeric", month: "short", year: "numeric" }),
  weekdayDay: make({ weekday: "short", day: "numeric", month: "short" }),
  long: make({ weekday: "long", day: "numeric", month: "long" }),
  full: make({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  month: make({ month: "long", year: "numeric" }),
  monthShort: make({ month: "short" }),
  weekdayShort: make({ weekday: "short" }),
  weekdayLong: make({ weekday: "long" }),
};

export const fmtDay = (key: DayKey) => F.dayMonth.format(utc(key));
export const fmtDayYear = (key: DayKey) => F.dayMonthYear.format(utc(key));
export const fmtWeekdayDay = (key: DayKey) => F.weekdayDay.format(utc(key));
export const fmtLong = (key: DayKey) => F.long.format(utc(key));
export const fmtFull = (key: DayKey) => F.full.format(utc(key));
export const fmtMonth = (month: MonthKey) => F.month.format(utc(monthStart(month)));
export const fmtMonthShort = (key: DayKey) => F.monthShort.format(utc(key));
// formatRange is ES2021; the project's TypeScript lib stops at ES2020.
type RangeFormat = Intl.DateTimeFormat & { formatRange(a: Date, b: Date): string };
export const fmtSpan = (from: DayKey, to: DayKey) =>
  from === to ? fmtDayYear(from) : (F.dayMonthYear as RangeFormat).formatRange(utc(from), utc(to));

/** Weekday names in display order, honouring the week-start setting. */
export function weekdays(weekStart: WeekStart) {
  return Array.from({ length: 7 }, (_, i) => {
    const index = (weekStart + i) % 7;
    const ref = utc(addDays("2024-01-07", index)); // 7 January 2024 was a Sunday
    return {
      index,
      short: F.weekdayShort.format(ref),
      long: F.weekdayLong.format(ref),
      weekend: index === 0 || index === 6,
    };
  });
}

export const timeOf = (t: LocalTime) => t.slice(11, 16);

export function fmtDuration(from: LocalTime, to: LocalTime): string {
  const minutes = Math.max(0, Math.round((Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 60 * 24) {
    const m = minutes % 60;
    return m ? `${Math.floor(minutes / 60)} h ${m} min` : `${minutes / 60} h`;
  }
  const days = Math.round(minutes / (60 * 24));
  return `${days} ${days === 1 ? "day" : "days"}`;
}
