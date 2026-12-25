import type { ClosedTrade } from "./calc";
import {
  addDays,
  addMonths,
  fmtSpan,
  isDayKey,
  monthEnd,
  monthOf,
  monthStart,
  startOfWeek,
} from "./dates";
import type { ParamChanges } from "./router";
import type { Account, DayKey, Outcome, Side, Unit, WeekStart } from "./types";

export type RangeId =
  | "all"
  | "today"
  | "week"
  | "month"
  | "last-month"
  | "30d"
  | "90d"
  | "year"
  | "custom";

export const RANGE_PRESETS: { id: Exclude<RangeId, "custom">; label: string }[] = [
  { id: "all", label: "All time" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "year", label: "This year" },
];

export type Plan = "followed" | "broke";

export interface Filters {
  range: RangeId;
  from?: DayKey;
  to?: DayKey;
  accounts: string[];
  symbols: string[];
  sides: Side[];
  setups: string[];
  results: Outcome[];
  plan: Plan[];
  mistakes: string[];
  unit: Unit;
}

export interface Range {
  id: RangeId;
  label: string;
  from?: DayKey;
  to?: DayKey;
}

/** Parameters that travel between dashboard, log, reports and progress. */
const CARRIED = [
  "range",
  "from",
  "to",
  "account",
  "symbol",
  "side",
  "setup",
  "result",
  "plan",
  "mistake",
  "unit",
];

export function carry(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams();
  for (const key of CARRIED) params.getAll(key).forEach((v) => next.append(key, v));
  return next;
}

const oneOf = <T extends string>(values: string[], allowed: readonly T[]): T[] =>
  allowed.filter((a) => values.includes(a));

export function parseFilters(params: URLSearchParams): Filters {
  const list = (key: string) => [...new Set(params.getAll(key).filter(Boolean))];
  const from = params.get("from");
  const to = params.get("to");
  const custom = isDayKey(from) && isDayKey(to);
  const preset = RANGE_PRESETS.find((p) => p.id === params.get("range"))?.id ?? "all";
  return {
    range: custom ? "custom" : preset,
    from: custom ? (from < to ? from : to) : undefined,
    to: custom ? (from < to ? to : from) : undefined,
    accounts: list("account"),
    symbols: list("symbol"),
    sides: oneOf(list("side"), ["long", "short"]),
    setups: list("setup"),
    results: oneOf(list("result"), ["win", "even", "loss"]),
    plan: oneOf(list("plan"), ["followed", "broke"]),
    mistakes: list("mistake"),
    unit: params.get("unit") === "r" ? "r" : "money",
  };
}

export function resolveRange(f: Filters, today: DayKey, weekStart: WeekStart): Range {
  const label = RANGE_PRESETS.find((p) => p.id === f.range)?.label ?? "";
  const span = (from: DayKey, to: DayKey): Range => ({ id: f.range, label, from, to });
  const month = monthOf(today);
  switch (f.range) {
    case "today":
      return span(today, today);
    case "week": {
      const start = startOfWeek(today, weekStart);
      return span(start, addDays(start, 6));
    }
    case "month":
      return span(monthStart(month), monthEnd(month));
    case "last-month": {
      const last = addMonths(month, -1);
      return span(monthStart(last), monthEnd(last));
    }
    case "30d":
      return span(addDays(today, -29), today);
    case "90d":
      return span(addDays(today, -89), today);
    case "year":
      return span(`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`);
    case "custom":
      return { id: "custom", label: fmtSpan(f.from!, f.to!), from: f.from, to: f.to };
    default:
      return { id: "all", label };
  }
}

export type Facet = "symbols" | "sides" | "setups" | "results" | "plan" | "mistakes";

export const inRange = (day: DayKey, range: Range) =>
  (!range.from || day >= range.from) && (!range.to || day <= range.to);

/** Account selection is applied before this. `skip` ignores one facet, for option counts. */
export function matches(t: ClosedTrade, f: Filters, range: Range, skip?: Facet): boolean {
  if (!inRange(t.day, range)) return false;
  if (skip !== "symbols" && f.symbols.length && !f.symbols.includes(t.symbol)) return false;
  if (skip !== "sides" && f.sides.length && !f.sides.includes(t.side)) return false;
  if (skip !== "setups" && f.setups.length && !f.setups.includes(t.setup)) return false;
  if (skip !== "results" && f.results.length && !f.results.includes(t.outcome)) return false;
  if (skip !== "plan" && f.plan.length && !f.plan.includes(t.followedPlan ? "followed" : "broke"))
    return false;
  if (skip !== "mistakes" && f.mistakes.length && !t.mistakes.some((m) => f.mistakes.includes(m)))
    return false;
  return true;
}

export const FACET_PARAM: Record<Facet, string> = {
  symbols: "symbol",
  sides: "side",
  setups: "setup",
  results: "result",
  plan: "plan",
  mistakes: "mistake",
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  win: "Win",
  even: "Breakeven",
  loss: "Loss",
};
export const PLAN_LABEL: Record<Plan, string> = { followed: "Followed", broke: "Not followed" };
export const SIDE_LABEL: Record<Side, string> = { long: "Long", short: "Short" };

/**
 * Changing the period resets the bar size and calendar month, so both go back to
 * whatever suits the new range.
 */
export const RANGE_RESET: ParamChanges = { bars: null, month: null };

export const CLEAR_FILTERS: ParamChanges = {
  range: null,
  from: null,
  to: null,
  account: null,
  symbol: null,
  side: null,
  setup: null,
  result: null,
  plan: null,
  mistake: null,
  ...RANGE_RESET,
};

export interface Chip {
  id: string;
  group: string;
  value: string;
  remove: ParamChanges;
}

export function chipsFor(f: Filters, range: Range, accounts: Account[]): Chip[] {
  const chips: Chip[] = [];
  if (range.id !== "all") {
    chips.push({
      id: "range",
      group: "Closed",
      value: range.label,
      remove: { range: null, from: null, to: null, ...RANGE_RESET },
    });
  }
  const push = <T extends string>(param: string, group: string, values: T[], label: (v: T) => string) => {
    for (const v of values) {
      chips.push({
        id: `${param}:${v}`,
        group,
        value: label(v),
        remove: { [param]: values.filter((other) => other !== v) },
      });
    }
  };
  const names = new Map(accounts.map((a) => [a.id, a.name]));
  push(
    "account",
    "Account",
    f.accounts.filter((id) => names.has(id)),
    (id) => names.get(id)!,
  );
  push("side", "Side", f.sides, (v) => SIDE_LABEL[v]);
  push("result", "Result", f.results, (v) => OUTCOME_LABEL[v]);
  push("setup", "Setup", f.setups, (v) => v);
  push("symbol", "Symbol", f.symbols, (v) => v);
  push("plan", "Plan", f.plan, (v) => PLAN_LABEL[v]);
  push("mistake", "Mistake", f.mistakes, (v) => v);
  return chips;
}

/** Filters set inside the Filters popover, not counting period and accounts. */
export const facetCount = (f: Filters) =>
  f.symbols.length +
  f.sides.length +
  f.setups.length +
  f.results.length +
  f.plan.length +
  f.mistakes.length;
