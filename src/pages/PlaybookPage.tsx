import { ArrowRight } from "lucide-react";
import { useMemo } from "react";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { InfoTip, Link, Panel, toneOf } from "../components/ui";
import { tally, valueOf, type ClosedTrade } from "../lib/calc";
import { percent, ratio, rMultiple } from "../lib/format";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

interface Row {
  setup: string;
  trades: ClosedTrade[];
  winRate: number | null;
  factor: number | null;
  avgR: number;
  value: number;
  best: number;
  worst: number;
}

/** One row per setup: what was traded, how it went, and what it was worth. */
function useRows(): Row[] {
  const { trades, basis, unit } = useView();
  return useMemo(() => {
    const groups = new Map<string, ClosedTrade[]>();
    for (const t of trades) {
      const list = groups.get(t.setup);
      if (list) list.push(t);
      else groups.set(t.setup, [t]);
    }
    return [...groups.entries()]
      .map(([setup, list]) => {
        const s = tally(list, basis);
        let gain = 0;
        let loss = 0;
        for (const t of list) {
          const v = valueOf(t, basis.unit);
          if (t.outcome === "win") gain += v;
          if (t.outcome === "loss") loss -= v;
        }
        const values = list.map((t) => valueOf(t, unit));
        return {
          setup,
          trades: list,
          winRate: s.winRate,
          factor: loss > 0 ? gain / loss : gain > 0 ? Infinity : null,
          avgR: s.r / list.length,
          value: s.value,
          best: Math.max(...values),
          worst: Math.min(...values),
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [trades, basis, unit]);
}

export function PlaybookPage() {
  const { workspace, unit, fmt, href } = useView();
  const rows = useRows();
  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);

  return (
    <>
      <HeaderBar title="Playbook" controls={ready} />
      {ready && rows.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        {empty ?? (
          <Panel
            title={`Results by setup`}
            info={
              <InfoTip label="How this table is built">
                <p>
                  Every setup in view, ranked by what it has made. Win rate leaves out breakeven trades, and profit
                  factor is gross profit divided by gross loss. Use a row to open that setup in the trade log.
                </p>
              </InfoTip>
            }
          >
            <table className="w-full border-separate border-spacing-0 text-[13px]">
              <thead>
                <tr className="text-left text-[12px] text-fg-3 [&>th]:h-8 [&>th]:pl-4 [&>th]:font-medium">
                  <th>Setup</th>
                  <th className="text-right">Trades</th>
                  <th className="text-right">Win rate</th>
                  <th className="hidden text-right @min-[40rem]/main:table-cell">Profit factor</th>
                  <th className="hidden text-right @min-[48rem]/main:table-cell">Average R</th>
                  <th className="hidden text-right @min-[54rem]/main:table-cell">Best / worst</th>
                  <th className="pr-4 text-right @min-[58rem]/main:pr-0">Net P&L</th>
                  <th className="hidden w-[22%] pr-4 @min-[58rem]/main:table-cell">
                    <span className="sr-only">Net P&L to scale</span>
                  </th>
                  <th className="w-8 pr-3">
                    <span className="sr-only">Open in the log</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.setup} className="[&>td]:h-12 [&>td]:border-t [&>td]:border-line [&>td]:pl-4">
                    <td className="font-medium">{r.setup}</td>
                    <td className="num text-right text-fg-2">{r.trades.length}</td>
                    <td className="num text-right text-fg-2">{percent(r.winRate, 0)}</td>
                    <td className="num hidden text-right text-fg-2 @min-[40rem]/main:table-cell">
                      {ratio(r.factor)}
                    </td>
                    <td className="num hidden text-right @min-[48rem]/main:table-cell">
                      <span className={cn(r.avgR > 0 ? "text-profit" : r.avgR < 0 ? "text-loss" : "text-fg-2")}>
                        {rMultiple(r.avgR)}
                      </span>
                    </td>
                    <td className="num hidden text-right text-fg-2 @min-[54rem]/main:table-cell">
                      <span className="text-profit">{fmt.compact(r.best).replace("+", "")}</span>
                      <span className="px-1 text-fg-3">/</span>
                      <span className="text-loss">{fmt.compact(r.worst).replace("+", "")}</span>
                    </td>
                    <td className={cn("num pr-4 text-right font-semibold @min-[58rem]/main:pr-0", toneOf(r.value))}>
                      {fmt.headline(r.value)}
                    </td>
                    <td className="hidden pr-4 @min-[58rem]/main:table-cell">
                      <span className="relative block h-2.5" aria-hidden>
                        <span className="absolute inset-y-0 w-1/2 bg-track" />
                        <span
                          className={cn(
                            "absolute inset-y-0 rounded-[2px]",
                            r.value >= 0 ? "bg-profit" : "bg-loss",
                          )}
                          style={{
                            width: `${(Math.abs(r.value) / max) * 50}%`,
                            left: r.value >= 0 ? "50%" : `${50 - (Math.abs(r.value) / max) * 50}%`,
                          }}
                        />
                      </span>
                    </td>
                    <td className="pr-3 text-right">
                      <Link
                        to={href("/log", { setup: r.setup })}
                        aria-label={`Open ${r.setup} in the trade log`}
                        className="inline-grid size-7 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg"
                      >
                        <ArrowRight size={15} aria-hidden />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-line px-4 py-3 text-[13px] text-fg-3">
              {unit === "r" ? "Amounts are in R." : "Amounts are net of fees."}
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
