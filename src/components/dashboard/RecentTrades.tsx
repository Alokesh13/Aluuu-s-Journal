import { useMemo } from "react";
import type { ClosedTrade } from "../../lib/calc";
import { fmtDay } from "../../lib/dates";
import { money, rMultiple } from "../../lib/format";
import { navigate } from "../../lib/router";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Link, Panel, SideLabel, toneFor } from "../ui";

const LIMIT = 11;

export function RecentTrades({ className }: { className?: string }) {
  const { trades, unit, href } = useView();
  const rows = useMemo(() => trades.slice(-LIMIT).reverse(), [trades]);

  // Colour follows the unit on screen, and the other column is the first to go.
  const secondary = "hidden text-fg-2 @min-[23rem]/trades:table-cell";
  const rClass = (t: ClosedTrade) => (unit === "r" ? cn("font-semibold", toneFor(t.outcome)) : secondary);
  const netClass = (t: ClosedTrade) => (unit === "money" ? cn("font-semibold", toneFor(t.outcome)) : secondary);

  return (
    <Panel
      title="Recent trades"
      className={cn("@container/trades", className)}
      actions={
        <Link
          to={href("/log")}
          className="no-print rounded-md px-2 py-1 text-[13px] font-medium text-accent-text hover:bg-raised"
        >
          View all
        </Link>
      }
    >
      <table className={cn("mb-1.5 w-full border-separate border-spacing-0", rows.length === LIMIT && "flex-1")}>
        <thead>
          <tr className="text-left text-[12px] text-fg-3 [&>th]:h-7 [&>th]:font-medium [&>th]:whitespace-nowrap">
            <th className="pl-4">Closed</th>
            <th className="pl-4">Symbol</th>
            <th className="pl-4">Side</th>
            <th className="hidden w-full pl-4 @min-[29rem]/trades:table-cell">Setup</th>
            <th className={cn("pl-3 text-right", unit === "money" && "hidden @min-[23rem]/trades:table-cell")}>R</th>
            <th className={cn("pr-4 pl-3 text-right", unit === "r" && "hidden @min-[23rem]/trades:table-cell")}>
              Net P&L
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const to = href(`/trade/${t.id}`);
            return (
              <tr
                key={t.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a")) return;
                  navigate(to);
                }}
                className="cursor-pointer text-[13px] hover:bg-raised [&>td]:h-9 [&>td]:border-t [&>td]:border-line [&>td]:py-0"
              >
                <td className="num pl-4 text-fg-2">
                  <time dateTime={t.closedAt}>{fmtDay(t.day)}</time>
                </td>
                <td className="pl-4">
                  <Link to={to} className="num font-semibold hover:underline" aria-label={`${t.symbol}, open trade`}>
                    {t.symbol}
                  </Link>
                </td>
                <td className="pl-4">
                  <SideLabel side={t.side} />
                </td>
                <td className="hidden w-full max-w-0 truncate pl-4 text-fg-2 @min-[29rem]/trades:table-cell" title={t.setup}>
                  {t.setup}
                </td>
                <td className={cn("num pl-3 text-right", rClass(t))}>{rMultiple(t.r)}</td>
                <td className={cn("num pr-4 pl-3 text-right", netClass(t))}>
                  {money(t.net, t.currency, { signed: true })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
