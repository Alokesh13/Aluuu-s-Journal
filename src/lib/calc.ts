import { addDays, monthEnd, monthOf, monthStart, startOfWeek } from "./dates";
import { percent, ratio } from "./format";
import type {
  Account,
  BarMode,
  Currency,
  DayKey,
  LocalTime,
  Outcome,
  Trade,
  Unit,
  WeekStart,
} from "./types";

const EPS = 1e-9;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const sum = <T,>(list: T[], pick: (item: T) => number) => list.reduce((acc, item) => acc + pick(item), 0);
const cents = (v: number) => Math.round(v * 100) / 100;

/* ------------------------------------------------------------------ trades */

export interface ClosedTrade extends Trade {
  closedAt: LocalTime;
  /** Null when the result was entered by hand rather than priced out. */
  exit: number | null;
  /** The day the trade closed. Realised P&L belongs here. */
  day: DayKey;
  currency: Currency;
  net: number;
  risk: number;
  r: number;
  outcome: Outcome;
}

export function riskOf(t: Trade, account: Account): number {
  // A risk amount typed in by the trader is the truth; a percentage is the same
  // thing expressed against the account, and the stop is the fallback for trades
  // recorded before either existed.
  if (t.risk !== undefined && t.risk > EPS) return t.risk;
  if (t.riskPct !== undefined && t.riskPct > EPS)
    return Math.max(EPS, (account.startingBalance * t.riskPct) / 100);
  const fromStop =
    t.stop === null ? 0 : Math.abs(t.entry - t.stop) * t.quantity * t.pointValue;
  if (fromStop > EPS) return fromStop;
  return Math.max(0.01, (account.startingBalance * account.defaultRiskPct) / 100);
}

export function netOf(t: Trade, exit: number): number {
  const direction = t.side === "long" ? 1 : -1;
  return cents((exit - t.entry) * direction * t.quantity * t.pointValue - t.fees);
}

export const outcomeOf = (value: number, threshold: number): Outcome =>
  Math.abs(value) <= threshold + EPS ? "even" : value > 0 ? "win" : "loss";

/**
 * The last answer, kept for as long as its inputs are the same object. Several
 * screens ask for the same list during one render (the dashboard, a panel, the
 * form's running balance), and a journal with thousands of trades should not be
 * walked once per ask.
 */
let lastClosed: { trades: Trade[]; accounts: Account[]; band: number; out: ClosedTrade[] } | null = null;

/** Closed trades with derived figures, oldest close first. */
export function closeTrades(trades: Trade[], accounts: Account[], band: number): ClosedTrade[] {
  if (
    lastClosed &&
    lastClosed.trades === trades &&
    lastClosed.accounts === accounts &&
    lastClosed.band === band
  ) {
    return lastClosed.out;
  }
  const out = deriveClosed(trades, accounts, band);
  lastClosed = { trades, accounts, band, out };
  return out;
}

function deriveClosed(trades: Trade[], accounts: Account[], band: number): ClosedTrade[] {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const out: ClosedTrade[] = [];
  for (const t of trades) {
    const account = byId.get(t.accountId);
    if (!account || t.closedAt === null) continue;
    // A hand-entered result wins; otherwise the exit price decides.
    if (t.net === undefined && t.exit === null) continue;
    const net = t.net ?? netOf(t, t.exit!);
    const risk = riskOf(t, account);
    const r = net / risk;
    out.push({
      ...t,
      closedAt: t.closedAt,
      exit: t.exit,
      day: t.closedAt.slice(0, 10),
      currency: account.currency,
      net,
      risk,
      r,
      outcome: t.result ?? outcomeOf(r, band),
    });
  }
  return out.sort((a, b) =>
    a.closedAt === b.closedAt ? (a.id < b.id ? -1 : 1) : a.closedAt < b.closedAt ? -1 : 1,
  );
}

export const valueOf = (t: ClosedTrade, unit: Unit) => (unit === "r" ? t.r : t.net);

/* ------------------------------------------------------------------ grades */

export type Letter = "A+" | "A" | "B" | "C" | "D" | "F";

export interface Grade {
  letter: Letter;
  score: number;
  result: number;
  execution: number;
}

export const GRADE_STEPS: [Letter, number][] = [
  ["A+", 92],
  ["A", 80],
  ["B", 65],
  ["C", 50],
  ["D", 35],
  ["F", 0],
];

const letterFor = (score: number): Letter =>
  (GRADE_STEPS.find(([, from]) => score >= from) ?? GRADE_STEPS[5])[0];

/**
 * Half result (+3R scores 100, −3R scores 0), half execution (planned and clean
 * scores 1, planned with a mistake 0.5, off plan 0). The letter is taken from
 * the rounded score so it always agrees with the number printed beside it.
 */
export function gradeDay(trades: ClosedTrade[]): Grade {
  const r = sum(trades, (t) => t.r);
  const result = clamp(((r + 3) / 6) * 100, 0, 100);
  const credit = sum(trades, (t) => (!t.followedPlan ? 0 : t.mistakes.length ? 0.5 : 1));
  const execution = trades.length ? (credit / trades.length) * 100 : 0;
  const score = Math.round((result + execution) / 2 + EPS);
  return { letter: letterFor(score), score, result, execution };
}

/* ----------------------------------------------------------------- periods */

export interface Tally {
  trades: ClosedTrade[];
  /** Total in the active unit. */
  value: number;
  r: number;
  wins: number;
  losses: number;
  evens: number;
  winRate: number | null;
  outcome: Outcome;
}

export interface PeriodStat extends Tally {
  key: string;
  from: DayKey;
  to: DayKey;
  /** Running total at the end of the period, in the active unit. */
  total: number;
}

export interface DayStat extends PeriodStat {
  grade: Grade;
}

interface Basis {
  unit: Unit;
  band: number;
}

export function tally(trades: ClosedTrade[], { unit, band }: Basis): Tally {
  let wins = 0;
  let losses = 0;
  let evens = 0;
  for (const t of trades) {
    if (t.outcome === "win") wins++;
    else if (t.outcome === "loss") losses++;
    else evens++;
  }
  const value = sum(trades, (t) => valueOf(t, unit));
  // In money the band scales with the average risk taken, which is the same
  // test the individual trades pass through.
  const threshold =
    unit === "r" || !trades.length ? band : (band * sum(trades, (t) => t.risk)) / trades.length;
  return {
    trades,
    value,
    r: sum(trades, (t) => t.r),
    wins,
    losses,
    evens,
    winRate: wins + losses ? wins / (wins + losses) : null,
    outcome: outcomeOf(value, threshold),
  };
}

export function groupDays(trades: ClosedTrade[], basis: Basis): DayStat[] {
  const byDay = new Map<DayKey, ClosedTrade[]>();
  for (const t of trades) {
    const list = byDay.get(t.day);
    if (list) list.push(t);
    else byDay.set(t.day, [t]);
  }
  let total = 0;
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, list]) => {
      const t = tally(list, basis);
      total += t.value;
      return { ...t, key: day, from: day, to: day, total, grade: gradeDay(list) };
    });
}

export function periodKey(day: DayKey, mode: BarMode, weekStart: WeekStart): string {
  return mode === "day" ? day : mode === "week" ? startOfWeek(day, weekStart) : monthOf(day);
}

export function groupPeriods(
  days: DayStat[],
  mode: BarMode,
  weekStart: WeekStart,
  basis: Basis,
): PeriodStat[] {
  if (mode === "day") return days;
  const buckets = new Map<string, DayStat[]>();
  for (const d of days) {
    const key = periodKey(d.key, mode, weekStart);
    const list = buckets.get(key);
    if (list) list.push(d);
    else buckets.set(key, [d]);
  }
  return [...buckets.entries()].map(([key, list]) => ({
    ...tally(
      list.flatMap((d) => d.trades),
      basis,
    ),
    key,
    from: mode === "week" ? key : monthStart(key),
    to: mode === "week" ? addDays(key, 6) : monthEnd(key),
    total: list[list.length - 1].total,
  }));
}

/* ----------------------------------------------------------------- metrics */

export interface Metrics extends Tally {
  count: number;
  byCurrency: { currency: Currency; net: number }[];
  fees: number;
  grossProfit: number;
  grossLoss: number;
  /** What the breakeven trades add up to, so the totals can be reconciled. */
  scratch: number;
  profitFactor: number | null;
  avgWin: number;
  avgLoss: number;
  payoff: number | null;
  dayWins: number;
  dayLosses: number;
  dayEvens: number;
  dayWinRate: number | null;
  /** Largest fall from a peak, as a share of that peak. */
  drawdownPct: number;
  /** Largest fall from a peak, in the active unit. */
  drawdown: number;
  recovery: number | null;
  weeks: number;
  greenWeeks: number;
  consistency: number | null;
}

/** n ÷ d, infinite when there is profit and nothing against it, null when there is neither. */
const divide = (n: number, d: number): number | null => (d > EPS ? n / d : n > EPS ? Infinity : null);

function drawdownOf(baseline: number, steps: number[]) {
  let equity = baseline;
  let peak = baseline;
  let amount = 0;
  let pct = 0;
  for (const step of steps) {
    equity += step;
    peak = Math.max(peak, equity);
    amount = Math.max(amount, peak - equity);
    if (peak > 0) pct = Math.max(pct, (peak - equity) / peak);
  }
  return { amount, pct: Math.min(1, pct) };
}

export interface MetricInput {
  /** Trades in view. */
  trades: ClosedTrade[];
  days: DayStat[];
  /** Everything the selected accounts have closed, whatever the other filters say. */
  accountTrades: ClosedTrade[];
  accounts: Account[];
  rangeStart: DayKey | undefined;
  mixed: boolean;
  basis: Basis;
  weekStart: WeekStart;
}

export function computeMetrics(input: MetricInput): Metrics {
  const { trades, days, accountTrades, accounts, rangeStart, mixed, basis, weekStart } = input;
  const { unit } = basis;
  const base = tally(trades, basis);

  const winners = trades.filter((t) => t.outcome === "win");
  const losers = trades.filter((t) => t.outcome === "loss");
  const grossProfit = sum(winners, (t) => valueOf(t, unit));
  const grossLoss = -sum(losers, (t) => valueOf(t, unit));
  const avgWin = winners.length ? grossProfit / winners.length : 0;
  const avgLoss = losers.length ? grossLoss / losers.length : 0;

  const dayWins = days.filter((d) => d.outcome === "win").length;
  const dayLosses = days.filter((d) => d.outcome === "loss").length;

  // Drawdown starts from the balance the accounts had when the range opened:
  // starting balances plus everything closed before it. Accounts in different
  // currencies are each converted to R by their own average risk first.
  const prior = rangeStart ? accountTrades.filter((t) => t.day < rangeStart) : [];
  let baseline = 0;
  for (const a of accounts) {
    const opening = a.startingBalance + sum(prior, (t) => (t.accountId === a.id ? t.net : 0));
    if (!mixed) {
      baseline += opening;
      continue;
    }
    const own = accountTrades.filter((t) => t.accountId === a.id);
    const avgRisk = own.length
      ? sum(own, (t) => t.risk) / own.length
      : Math.max(0.01, (a.startingBalance * a.defaultRiskPct) / 100);
    baseline += opening / avgRisk;
  }
  const onBalance = drawdownOf(baseline, trades.map((t) => (mixed ? t.r : t.net)));
  const inUnit = unit === "r" ? drawdownOf(0, trades.map((t) => t.r)).amount : onBalance.amount;
  const netOnBalance = sum(trades, (t) => (mixed ? t.r : t.net));

  const weekTotals = groupPeriods(days, "week", weekStart, basis);
  const greenWeeks = weekTotals.filter((w) => w.value > EPS).length;

  const currencies = new Map<Currency, number>(accounts.map((a) => [a.currency, 0]));
  for (const t of trades) currencies.set(t.currency, (currencies.get(t.currency) ?? 0) + t.net);

  return {
    ...base,
    count: trades.length,
    byCurrency: [...currencies].map(([currency, net]) => ({ currency, net })),
    fees: mixed ? 0 : sum(trades, (t) => t.fees),
    grossProfit,
    grossLoss,
    scratch: base.value - grossProfit + grossLoss,
    profitFactor: divide(grossProfit, grossLoss),
    avgWin,
    avgLoss,
    payoff: divide(avgWin, avgLoss),
    dayWins,
    dayLosses,
    dayEvens: days.length - dayWins - dayLosses,
    dayWinRate: dayWins + dayLosses ? dayWins / (dayWins + dayLosses) : null,
    drawdownPct: onBalance.pct,
    drawdown: inUnit,
    recovery: divide(Math.max(0, netOnBalance), onBalance.amount),
    weeks: weekTotals.length,
    greenWeeks,
    consistency: weekTotals.length ? greenWeeks / weekTotals.length : null,
  };
}

/* -------------------------------------------------------------- edge score */

export interface EdgeAxis {
  id: string;
  label: string;
  weight: number;
  value: string;
  /** Human-readable scale, for example "0 at 0.80, 100 at 2.40". */
  scale: string;
  meaning: string;
  score: number;
}

export type Verdict = "Strong" | "Solid" | "Developing" | "No clear edge yet";

export interface Edge {
  axes: EdgeAxis[];
  score: number;
  verdict: Verdict;
}

export const EDGE_MARKS = [40, 60, 80] as const;
export const EDGE_MIN_TRADES = 20;

/** `from` scores 0 and `to` scores 100. Passing them reversed inverts the axis. */
const linear = (v: number | null, from: number, to: number) =>
  v === null ? 0 : clamp(((v === Infinity ? to : v) - from) / (to - from), 0, 1) * 100;

export const verdictFor = (score: number): Verdict =>
  score >= EDGE_MARKS[2]
    ? "Strong"
    : score >= EDGE_MARKS[1]
      ? "Solid"
      : score >= EDGE_MARKS[0]
        ? "Developing"
        : "No clear edge yet";

export function edgeScore(m: Metrics): Edge {
  const axes: EdgeAxis[] = [
    {
      id: "winRate",
      label: "Win rate",
      weight: 15,
      value: percent(m.winRate),
      scale: "0 at 25%, 100 at 65%",
      meaning: "Wins as a share of decided trades",
      score: linear(m.winRate, 0.25, 0.65),
    },
    {
      id: "profitFactor",
      label: "Profit factor",
      weight: 25,
      value: ratio(m.profitFactor),
      scale: "0 at 0.80, 100 at 2.40",
      meaning: "Gross profit ÷ gross loss",
      score: linear(m.profitFactor, 0.8, 2.4),
    },
    {
      id: "payoff",
      label: "Avg win / loss",
      weight: 20,
      value: ratio(m.payoff),
      scale: "0 at 0.50, 100 at 2.50",
      meaning: "Average win ÷ average loss",
      score: linear(m.payoff, 0.5, 2.5),
    },
    {
      id: "drawdown",
      label: "Drawdown",
      weight: 20,
      value: percent(m.drawdownPct),
      scale: "100 at 0%, 0 at 20%",
      meaning: "Largest fall from a balance peak",
      score: linear(m.drawdownPct, 0.2, 0),
    },
    {
      id: "recovery",
      label: "Recovery factor",
      weight: 10,
      value: ratio(m.recovery ?? 0),
      scale: "0 at 0.00, 100 at 5.00",
      meaning: "Net profit ÷ largest drawdown",
      score: linear(m.recovery, 0, 5),
    },
    {
      id: "consistency",
      label: "Consistency",
      weight: 10,
      value: percent(m.consistency, 0),
      scale: "0 at 30%, 100 at 80%",
      meaning: "Share of weeks that finished positive",
      score: linear(m.consistency, 0.3, 0.8),
    },
  ];
  const score = Math.round(sum(axes, (a) => (a.score * a.weight) / 100) + EPS);
  return { axes, score, verdict: verdictFor(score) };
}

/* ---------------------------------------------------------------- balances */

export function accountBalances(accounts: Account[], closed: ClosedTrade[]): Map<string, number> {
  const out = new Map(accounts.map((a) => [a.id, a.startingBalance]));
  for (const t of closed) out.set(t.accountId, (out.get(t.accountId) ?? 0) + t.net);
  return out;
}
