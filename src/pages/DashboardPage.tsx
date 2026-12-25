import { useCallback, useMemo } from "react";
import { DayPanel } from "../components/dashboard/DayPanel";
import { EdgeScore } from "../components/dashboard/EdgeScore";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { EquityChart } from "../components/dashboard/EquityChart";
import { MonthCalendar } from "../components/dashboard/MonthCalendar";
import { PnlBars } from "../components/dashboard/PnlBars";
import { RecentTrades } from "../components/dashboard/RecentTrades";
import { StatCards } from "../components/dashboard/StatCards";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { computeMetrics, groupDays, groupPeriods, type PeriodStat } from "../lib/calc";
import { RANGE_RESET } from "../lib/filters";
import type { BarMode, DayKey } from "../lib/types";
import { useView } from "../lib/view";

/** Past this many trading days, single-day bars get too thin to read. */
const WEEKLY_FROM = 180;

export function DashboardPage() {
  const view = useView();
  const { trades, accountTrades, selected, range, mixed, basis, prefs, params, workspace, closed, setParams } = view;

  const days = useMemo(() => groupDays(trades, basis), [trades, basis]);
  const metrics = useMemo(
    () =>
      computeMetrics({
        trades,
        days,
        accountTrades,
        accounts: selected,
        rangeStart: range.from,
        mixed,
        basis,
        weekStart: prefs.weekStart,
      }),
    [trades, days, accountTrades, selected, range.from, mixed, basis, prefs.weekStart],
  );

  const picked = params.get("bars");
  const mode: BarMode =
    picked === "day" || picked === "week" || picked === "month"
      ? picked
      : days.length > WEEKLY_FROM
        ? "week"
        : "day";
  const periods = useMemo(
    () => groupPeriods(days, mode, prefs.weekStart, basis),
    [days, mode, prefs.weekStart, basis],
  );

  const openDay = useCallback((day: DayKey) => setParams({ day }, { overlay: true }), [setParams]);
  const openPeriod = (p: PeriodStat) =>
    mode === "day" ? openDay(p.from) : setParams({ range: null, from: p.from, to: p.to, ...RANGE_RESET });

  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  const size = prefs.dashSize;
  const cap = size === "min" ? "max-w-[70rem] mx-auto" : size === "med" ? "max-w-[96rem] mx-auto" : "";
  const chartHeight =
    size === "min"
      ? "min-h-[17rem] @min-[58rem]/main:min-h-[19rem]"
      : size === "full"
        ? "min-h-[24rem] @min-[58rem]/main:min-h-[28rem] @min-[120rem]/main:min-h-[36rem]"
        : "min-h-[21rem] @min-[58rem]/main:min-h-[24rem] @min-[120rem]/main:min-h-[33rem]";

  return (
    <>
      <HeaderBar title="Dashboard" controls={ready} />
      <div className={cap}>
      {ready && closed.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        {empty ?? (
          <>
            <StatCards metrics={metrics} />
            <div className="grid gap-3 @min-[46rem]/main:grid-cols-2 @min-[58rem]/main:grid-cols-[minmax(15.5rem,0.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <EdgeScore
                metrics={metrics}
                className="@min-[46rem]/main:col-span-2 @min-[58rem]/main:col-span-1"
              />
              <EquityChart
                days={days}
                metrics={metrics}
                onOpenDay={openDay}
                className={chartHeight}
              />
              <PnlBars
                periods={periods}
                mode={mode}
                onMode={(next) => setParams({ bars: next }, { replace: true })}
                onOpen={openPeriod}
                className={chartHeight}
              />
            </div>
            <div className="grid gap-3 @min-[58rem]/main:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @min-[120rem]/main:min-h-[32rem]">
              <RecentTrades />
              <MonthCalendar days={days} onOpenDay={openDay} />
            </div>
          </>
        )}
      </div>
      </div>
      <DayPanel />
    </>
  );
}
