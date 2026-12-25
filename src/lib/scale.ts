import { daysBetween, fmtDay, fmtMonthShort, monthOf } from "./dates";
import type { BarMode, DayKey } from "./types";

/** Round tick values that fall inside [min, max]. Zero is always one of them when in range. */
export function niceTicks(min: number, max: number, target: number): number[] {
  const span = max - min;
  if (!(span > 0)) return [0];
  const raw = span / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let i = Math.ceil(min / step - 1e-9); i * step <= max + step * 1e-9; i++)
    ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
}

/** A value range that always includes zero, with a little air at each end. */
export function paddedDomain(values: number[]): [number, number] {
  let lo = 0;
  let hi = 0;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (lo === hi) return [-1, 1];
  const pad = (hi - lo) * 0.07;
  return [lo < 0 ? lo - pad : 0, hi > 0 ? hi + pad : 0];
}

export interface DateTick {
  index: number;
  label: string;
}

const shortYear = (day: DayKey) => `\u2019${day.slice(2, 4)}`;

/**
 * Picks as many date labels as fit. Long spans are labelled at the first trading
 * day of a month, short ones at even steps counted back from the latest day.
 */
export function dateTicks(days: DayKey[], width: number, mode: BarMode = "day"): DateTick[] {
  if (!days.length) return [];
  const byMonth = mode === "month" || daysBetween(days[0], days[days.length - 1]) > 75;
  const fits = Math.max(1, Math.floor(width / (byMonth ? 52 : 58)));

  if (byMonth) {
    const starts: number[] = [];
    days.forEach((d, i) => {
      if (i === 0 ? mode === "month" : monthOf(d) !== monthOf(days[i - 1])) starts.push(i);
    });
    const every = Math.ceil(starts.length / fits);
    const px = (index: number) => (index / days.length) * width;
    const kept: number[] = [];
    starts.forEach((index, i) => {
      if (i % every === 0 && (!kept.length || px(index) - px(kept[kept.length - 1]) >= 44)) kept.push(index);
    });
    return kept.map((index, i) => {
      const day = days[index];
      const newYear = i === 0 || day.slice(0, 4) !== days[kept[i - 1]].slice(0, 4);
      return { index, label: newYear ? `${fmtMonthShort(day)} ${shortYear(day)}` : fmtMonthShort(day) };
    });
  }

  const every = Math.ceil(days.length / fits);
  const out: DateTick[] = [];
  for (let i = days.length - 1; i >= 0; i -= every) out.unshift({ index: i, label: fmtDay(days[i]) });
  return out;
}
