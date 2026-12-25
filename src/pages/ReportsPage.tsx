import { useMemo } from "react";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Panel, Segmented, toneOf } from "../components/ui";
import { tally, valueOf, type ClosedTrade } from "../lib/calc";
import { weekday, weekdays } from "../lib/dates";
import { SIDE_LABEL } from "../lib/filters";
import { percent, ratio, rMultiple } from "../lib/format";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

const GROUPS = ["setup", "symbol", "side", "weekday", "hour", "mistake"] as const;
type Group = (typeof GROUPS)[number];
const LABEL: Record<Group, string> = {
  setup: "Setup",
  symbol: "Symbol",
  side: "Side",
  weekday: "Weekday",
  hour: "Hour opened",
  mistake: "Mistake",
};

function Breakdown({ by }: { by: Group }) {
  const { trades, basis, prefs, fmt } = useView();
  const rows = useMemo(() => {
    const names = weekdays(prefs.weekStart);
    const keys = (t: ClosedTrade): string[] => {
      if (by === "setup") return [t.setup];
      if (by === "symbol") return [t.symbol];
      if (by === "side") return [SIDE_LABEL[t.side]];
      if (by === "weekday") return [names.find((d) => d.index === weekday(t.day))!.long];
      if (by === "hour") return [`${t.openedAt.slice(11, 13)}:00 to ${t.openedAt.slice(11, 13)}:59`];
      return t.mistakes.length ? t.mistakes : ["No mistakes"];
    };
    const groups = new Map<string, ClosedTrade[]>();
    for (const t of trades)
      for (const k of keys(t)) {
        const list = groups.get(k);
        if (list) list.push(t);
        else groups.set(k, [t]);
      }
    const out = [...groups].map(([name, list]) => {
      const s = tally(list, basis);
      let gain = 0;
      let loss = 0;
      for (const t of list) {
        const v = valueOf(t, basis.unit);
        if (t.outcome === "win") gain += v;
        if (t.outcome === "loss") loss -= v;
      }
      return { name, ...s, avgR: s.r / list.length, factor: loss > 0 ? gain / loss : gain > 0 ? Infinity : null };
    });
    if (by === "weekday") {
      const order = names.map((d) => d.long);
      return out.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    }
    if (by === "hour") return out.sort((a, b) => a.name.localeCompare(b.name));
    return out.sort((a, b) => b.value - a.value);
  }, [trades, basis, by, prefs.weekStart]);

  const low = Math.min(0, ...rows.map((r) => r.value));
  const high = Math.max(0, ...rows.map((r) => r.value));
  const span = high - low || 1;
  const zero = (-low / span) * 100;
  const wide = "hidden @min-[40rem]/main:table-cell";
  return (
    <Panel title={`Results by ${LABEL[by].toLowerCase()}`}>
      <table className="w-full border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-fg-3 [&>th]:h-8 [&>th]:pl-4 [&>th]:font-medium">
            <th>{LABEL[by]}</th>
            <th className="text-right">Trades</th>
            <th className="text-right">Win rate</th>
            <th className={cn(wide, "text-right")}>Profit factor</th>
            <th className={cn(wide, "text-right")}>Average R</th>
            <th className="pr-4 text-right @min-[56rem]/main:pr-0">Net P&L</th>
            <th className="hidden w-[32%] pr-4 @min-[56rem]/main:table-cell">
              <span className="sr-only">Net P&L to scale</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const share = (Math.abs(r.value) / span) * 100;
            return (
              <tr key={r.name} className="[&>td]:h-11 [&>td]:border-t [&>td]:border-line [&>td]:pl-4">
                <td className="font-medium">{r.name}</td>
                <td className="num text-right text-fg-2">{r.trades.length}</td>
                <td className="num text-right text-fg-2">{percent(r.winRate, 0)}</td>
                <td className={cn(wide, "num text-right text-fg-2")}>{ratio(r.factor)}</td>
                <td className={cn(wide, "num text-right text-fg-2")}>{rMultiple(r.avgR)}</td>
                <td className={cn("num pr-4 text-right font-semibold @min-[56rem]/main:pr-0", toneOf(r.value))}>
                  {fmt.headline(r.value)}
                </td>
                <td className="hidden pr-4 @min-[56rem]/main:table-cell">
                  <span className="relative block h-2.5" aria-hidden>
                    <span className="absolute inset-y-[-6px] w-px bg-line-strong" style={{ left: `${zero}%` }} />
                    <span
                      className={cn("absolute inset-y-0 rounded-[2px]", r.value >= 0 ? "bg-profit" : "bg-loss")}
                      style={{ width: `${share}%`, left: `${r.value >= 0 ? zero : zero - share}%` }}
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {by === "mistake" && (
        <p className="border-t border-line px-4 py-3 text-[13px] text-fg-3">
          A trade with two mistakes is counted under both.
        </p>
      )}
    </Panel>
  );
}

export function ReportsPage() {
  const { workspace, params, setParams, closed } = useView();
  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  const by = GROUPS.find((g) => g === params.get("by")) ?? "setup";
  return (
    <>
      <HeaderBar title="Reports" controls={ready} />
      {ready && closed.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        {empty ?? (
          <>
            <div className="no-print -mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
              <Segmented
                label="Group results by"
                value={by}
                options={GROUPS.map((g) => ({ value: g, label: LABEL[g] }))}
                onChange={(next) => setParams({ by: next === "setup" ? null : next })}
              />
            </div>
            <Breakdown by={by} />
          </>
        )}
      </div>
    </>
  );
}
