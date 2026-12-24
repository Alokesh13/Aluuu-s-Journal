import { useMemo } from "react";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { InfoTip, Link, Panel, toneOf } from "../components/ui";
import { computeMetrics, edgeScore, EDGE_MIN_TRADES, gradeDay, groupDays, groupPeriods } from "../lib/calc";
import { fmtMonth, fmtMonthShort } from "../lib/dates";
import { RANGE_RESET } from "../lib/filters";
import { percent, ratio } from "../lib/format";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

function Bar({ value, faint }: { value: number; faint?: boolean }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-[3px] bg-track" aria-hidden>
      <span
        className={cn("block h-full rounded-[3px] bg-accent", faint && "opacity-45")}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </span>
  );
}

function Months() {
  const { trades, accountTrades, selected, mixed, basis, prefs, workspace, fmt, href } = useView();
  const months = useMemo(() => {
    const days = groupDays(trades, basis);
    return groupPeriods(days, "month", prefs.weekStart, basis).map((p) => {
      const own = days.filter((d) => d.key >= p.from && d.key <= p.to);
      const metrics = computeMetrics({
        trades: p.trades,
        days: own,
        accountTrades,
        accounts: selected,
        rangeStart: p.from,
        mixed,
        basis,
        weekStart: prefs.weekStart,
      });
      const entries = Object.values(workspace.journal).filter((e) => e.day >= p.from && e.day <= p.to);
      return {
        ...p,
        factor: metrics.profitFactor,
        score: edgeScore(metrics).score,
        execution: gradeDay(p.trades).execution,
        discipline: entries.length ? entries.reduce((acc, e) => acc + e.discipline, 0) / entries.length : null,
      };
    });
  }, [trades, accountTrades, selected, mixed, basis, prefs.weekStart, workspace.journal]);

  const first = months[0];
  const last = months[months.length - 1];
  const wide = "hidden @min-[46rem]/main:table-cell";
  return (
    <>
      {months.length > 1 && (
        <p className="max-w-2xl text-pretty text-fg-2">
          Execution went from <span className="font-semibold text-fg">{Math.round(first.execution)}%</span> in{" "}
          {fmtMonth(first.key)} to <span className="font-semibold text-fg">{Math.round(last.execution)}%</span> in{" "}
          {fmtMonth(last.key)}, and the edge score from{" "}
          <span className="font-semibold text-fg">{first.score}</span> to{" "}
          <span className="font-semibold text-fg">{last.score}</span>.
        </p>
      )}
      <Panel
        title="Month by month"
        info={
          <InfoTip label="What these columns mean">
            <p>
              Execution gives full credit to planned trades with no mistakes, half to planned trades with one, and none
              to trades off plan. Discipline is the average score from your journal. A faded edge score means fewer than{" "}
              {EDGE_MIN_TRADES} trades that month.
            </p>
          </InfoTip>
        }
      >
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr className="text-left text-[12px] text-fg-3 [&>th]:h-8 [&>th]:pl-4 [&>th]:font-medium [&>th:last-child]:pr-4">
              <th>Month</th>
              <th className="text-right">Trades</th>
              <th className={cn(wide, "text-right")}>Win rate</th>
              <th className={cn(wide, "text-right")}>Profit factor</th>
              <th className={cn(wide, "text-right")}>Discipline</th>
              <th className="w-[17%]">Execution</th>
              <th className="w-[17%]">Edge score</th>
              <th className="text-right">Net P&L</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((m) => (
              <tr key={m.key} className="[&>td]:h-12 [&>td]:border-t [&>td]:border-line [&>td]:pl-4 [&>td:last-child]:pr-4">
                <td className="font-medium">
                  <Link
                    to={href("/dashboard", { range: null, from: m.from, to: m.to, ...RANGE_RESET })}
                    className="hover:underline"
                  >
                    <span className="@max-[34rem]/main:hidden">{fmtMonth(m.key)}</span>
                    <span className="@min-[34rem]/main:hidden">
                      {fmtMonthShort(m.from)} {m.key.slice(0, 4)}
                    </span>
                  </Link>
                </td>
                <td className="num text-right text-fg-2">{m.trades.length}</td>
                <td className={cn(wide, "num text-right text-fg-2")}>{percent(m.winRate, 0)}</td>
                <td className={cn(wide, "num text-right text-fg-2")}>{ratio(m.factor)}</td>
                <td className={cn(wide, "num text-right text-fg-2")}>
                  {m.discipline === null ? "–" : `${m.discipline.toFixed(1)} / 10`}
                </td>
                <td>
                  <span className="num mb-1 block font-medium">{Math.round(m.execution)}%</span>
                  <Bar value={m.execution} />
                </td>
                <td>
                  <span className="num mb-1 block font-medium">{m.score}</span>
                  <Bar value={m.score} faint={m.trades.length < EDGE_MIN_TRADES} />
                </td>
                <td className={cn("num text-right font-semibold", toneOf(m.value))}>{fmt.headline(m.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </>
  );
}

export function ProgressPage() {
  const { workspace, closed } = useView();
  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  return (
    <>
      <HeaderBar title="Progress tracker" controls={ready} />
      {ready && closed.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">{empty ?? <Months />}</div>
    </>
  );
}
