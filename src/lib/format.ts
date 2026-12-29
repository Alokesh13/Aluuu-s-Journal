import { LOCALE } from "./dates";
import type { Currency, Unit } from "./types";

const MINUS = "\u2212";
const SYMBOL: Record<Currency, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  CAD: "C$",
  AUD: "A$",
  CHF: "Fr\u00a0",
  JPY: "¥",
};

/** The glyph in front of an amount, for the places a full figure is too wide. */
export const currencySymbol = (currency: Currency): string => SYMBOL[currency];

const cache = new Map<number, Intl.NumberFormat>();
function digits(v: number, decimals: number): string {
  let f = cache.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    cache.set(decimals, f);
  }
  return f.format(v);
}

/** The sign comes from the rounded value, so −0.001 never prints as −0.00. */
function signOf(v: number, decimals: number, plus: boolean): string {
  const rounded = Math.round(Math.abs(v) * 10 ** decimals);
  if (rounded === 0) return "";
  return v < 0 ? MINUS : plus ? "+" : "";
}

export function money(
  v: number,
  currency: Currency,
  { signed = false, decimals = currency === "JPY" ? 0 : 2 }: { signed?: boolean; decimals?: number } = {},
): string {
  return `${signOf(v, decimals, signed)}${SYMBOL[currency]}${digits(Math.abs(v), decimals)}`;
}

export function rMultiple(
  v: number,
  { signed = true, decimals = 2 }: { signed?: boolean; decimals?: number } = {},
): string {
  return `${signOf(v, decimals, signed)}${digits(Math.abs(v), decimals)}R`;
}

function compactDigits(abs: number): string {
  if (abs >= 999_500) return `${digits(abs / 1e6, abs < 9_950_000 ? 1 : 0)}M`;
  if (abs >= 99_950) return `${digits(abs / 1e3, 0)}k`;
  if (abs >= 999.5) return `${digits(abs / 1e3, 1)}k`;
  return digits(abs, 0);
}

export function compactMoney(v: number, currency: Currency, signed = false): string {
  return `${signOf(v, 0, signed)}${SYMBOL[currency]}${compactDigits(Math.abs(v))}`;
}

/** Compact, without the trailing zero that round tick values would carry. */
const axisMoney = (v: number, currency: Currency) => compactMoney(v, currency).replace(/[.,]0(?=[kM]$)/, "");

export const percent = (v: number | null, decimals = 1): string => {
  if (v === null) return "–";
  const whole = v === 0 || v === 1;
  return `${digits(v * 100, whole ? 0 : decimals)}%`;
};

export const ratio = (v: number | null, decimals = 2): string =>
  v === null ? "–" : v === Infinity ? "∞" : digits(v, decimals);

export const count = (n: number, one: string, many = `${one}s`): string =>
  `${digits(n, 0)} ${n === 1 ? one : many}`;

export const price = (v: number): string => {
  const decimals = Math.min(5, Math.max(2, (String(v).split(".")[1] ?? "").length));
  return digits(v, decimals);
};

export const plainNumber = (v: number): string =>
  new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 4 }).format(v);

/** Formats a value in whichever unit the screen is showing. */
export interface Fmt {
  unit: Unit;
  /** Signed, precise: +$1,240.50 or +1.84R. */
  full(v: number): string;
  /** Unsigned, precise. */
  plain(v: number): string;
  /** Signed, short: +$1.2k or +1.8R. */
  compact(v: number): string;
  /** Axis ticks: $10k, −5R. */
  axis(v: number): string;
  /** Large figures. Decimals follow the target so they hold still while counting. */
  headline(v: number, target?: number): string;
}

export function makeFmt(unit: Unit, currency: Currency): Fmt {
  if (unit === "r") {
    return {
      unit,
      full: (v) => rMultiple(v),
      plain: (v) => rMultiple(v, { signed: false }),
      compact: (v) => rMultiple(v, { decimals: Math.abs(v) >= 100 ? 0 : 1 }),
      axis: (v) => rMultiple(v, { signed: false, decimals: Number.isInteger(v) ? 0 : 1 }),
      headline: (v, target = v) => rMultiple(v, { decimals: Math.abs(target) >= 10 ? 1 : 2 }),
    };
  }
  const cents = currency === "JPY" ? 0 : 2;
  return {
    unit,
    full: (v) => money(v, currency, { signed: true }),
    plain: (v) => money(v, currency),
    compact: (v) => compactMoney(v, currency, true),
    axis: (v) => axisMoney(v, currency),
    headline: (v, target = v) =>
      money(v, currency, { signed: true, decimals: Math.abs(target) >= 1000 ? 0 : cents }),
  };
}
