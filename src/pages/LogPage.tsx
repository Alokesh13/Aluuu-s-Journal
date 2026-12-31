import { ArrowDown, ArrowUp, Download, Pencil, Upload } from "lucide-react";
import { startTransition, useMemo, useState } from "react";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { useDialogs } from "../components/forms/dialogs";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Button, Link, Panel, SideLabel, toneFor } from "../components/ui";
import type { ClosedTrade } from "../lib/calc";
import { download, writeTrades } from "../lib/csv";
import { fmtDay, fmtDayYear, fmtDuration, timeOf } from "../lib/dates";
import { count, money, plainNumber, price, rMultiple } from "../lib/format";
import { navigate } from "../lib/router";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

type SortKey = "closed" | "r" | "net";
const PAGE = 50;

function OpenPositions() {
  const { workspace, selected, href } = useView();
  const ids = new Set(selected.map((a) => a.id));
  const currency = new Map(selected.map((a) => [a.id, a.currency]));
  const open = workspace.trades.filter((t) => t.closedAt === null && ids.has(t.accountId));
  if (!open.length) return null;
  return (
    <Panel title={open.length === 1 ? "Open position" : "Open positions"}>
      <ul className="px-4 pb-2">
        {open.map((t) => (
          <li key={t.id} className="border-t border-line">
            <Link
              to={href(`/trade/${t.id}`)}
              className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2.5 text-[13px] hover:bg-raised"
            >
              <span className="num font-semibold">{t.symbol}</span>
              <SideLabel side={t.side} />
              <span className="num text-fg-2">
                {plainNumber(t.quantity)} at {price(t.entry)}
              </span>
              <span className="text-fg-3">Opened {fmtDay(t.openedAt.slice(0, 10))}</span>
              {(t.risk !== undefined || t.stop !== null) && (
                <span className="num text-fg-3">
                  {money(
                    t.risk ?? Math.abs(t.entry - (t.stop ?? t.entry)) * t.quantity * t.pointValue,
                    currency.get(t.accountId) ?? "USD",
                  )}{" "}
                  at risk
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function TradeTable({ trades }: { trades: ClosedTrade[] }) {
  const { workspace, mixed, unit, href } = useView();
  const { openTrade } = useDialogs();
  // The row is a summary; the pencil opens the very same form the trade page
  // does, so a number can be corrected without leaving the log.
  const edit = (t: ClosedTrade) => openTrade({ trade: workspace.trades.find((w) => w.id === t.id) ?? t });
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: "closed", down: true });
  const [shown, setShown] = useState(PAGE);
  const accounts = new Map(workspace.accounts.map((a) => [a.id, a.name]));

  const sorted = useMemo(() => {
    const list = [...trades];
    // Amounts in different currencies cannot be ranked, so R decides instead.
    if (sort.key === "r" || (sort.key === "net" && mixed)) list.sort((a, b) => a.r - b.r);
    else if (sort.key === "net") list.sort((a, b) => a.net - b.net);
    return sort.down ? list.reverse() : list;
  }, [trades, sort, mixed]);

  const head = (key: SortKey, label: string, className?: string) => {
    const active = sort.key === key;
    const Arrow = sort.down ? ArrowDown : ArrowUp;
    return (
      <th className={className} aria-sort={active ? (sort.down ? "descending" : "ascending") : "none"}>
        <button
          type="button"
          onClick={() => startTransition(() => setSort({ key, down: active ? !sort.down : true }))}
          className={cn("inline-flex items-center gap-1 font-medium hover:text-fg", active && "text-fg")}
        >
          {label}
          {active && <Arrow size={12} aria-hidden />}
        </button>
      </th>
    );
  };
  const at = {
    setup: "hidden @min-[38rem]/main:table-cell",
    account: "hidden @min-[74rem]/main:table-cell",
    held: "hidden @min-[58rem]/main:table-cell",
    prices: "hidden @min-[50rem]/main:table-cell",
    review: "hidden @min-[66rem]/main:table-cell",
    second: "hidden @min-[24rem]/main:table-cell",
  };

  return (
    <Panel title={count(trades.length, "closed trade")}>
      <table className="w-full border-separate border-spacing-0 text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-fg-3 [&>th]:h-8 [&>th]:pl-4 [&>th]:font-medium [&>th]:whitespace-nowrap [&>th:last-child]:pr-4">
            {head("closed", "Closed")}
            <th>Symbol</th>
            <th>Side</th>
            <th className={at.setup}>Setup</th>
            <th className={at.account}>Account</th>
            <th className={cn(at.prices, "text-right")}>Entry</th>
            <th className={cn(at.prices, "text-right")}>Exit</th>
            <th className={at.held}>Held</th>
            <th className={at.review}>Review</th>
            {head("r", "R", cn("text-right", unit === "money" && at.second))}
            {head("net", "Net P&L", cn("text-right", unit === "r" && at.second))}
            <th className="w-9">
              <span className="sr-only">Edit</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((t) => {
            const to = href(`/trade/${t.id}`);
            const review = [...(t.followedPlan ? [] : ["Off plan"]), ...t.mistakes].join(", ");
            return (
              <tr
                key={t.id}
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest("a")) navigate(to);
                }}
                className="cursor-pointer hover:bg-raised [&>td]:h-10 [&>td]:border-t [&>td]:border-line [&>td]:pl-4 [&>td:last-child]:pr-4"
              >
                <td className="num text-fg-2">
                  <time dateTime={t.closedAt}>
                    <span className="@min-[50rem]/main:hidden">{fmtDay(t.day)}</span>
                    <span className="hidden @min-[50rem]/main:inline">
                      {fmtDayYear(t.day)} <span className="text-fg-3">{timeOf(t.closedAt)}</span>
                    </span>
                  </time>
                </td>
                <td>
                  <Link to={to} className="num font-semibold hover:underline" aria-label={`${t.symbol}, open trade`}>
                    {t.symbol}
                  </Link>
                </td>
                <td>
                  <SideLabel side={t.side} />
                </td>
                <td className={cn(at.setup, "text-fg-2")}>{t.setup}</td>
                <td className={cn(at.account, "text-fg-2")}>{accounts.get(t.accountId)}</td>
                <td className={cn(at.prices, "num text-right text-fg-2")}>{price(t.entry)}</td>
                <td className={cn(at.prices, "num text-right text-fg-2")}>{t.exit === null ? "–" : price(t.exit)}</td>
                <td className={cn(at.held, "num text-fg-2")}>{fmtDuration(t.openedAt, t.closedAt)}</td>
                <td className={cn(at.review, "text-fg-2")}>{review || <span className="text-fg-3">Clean</span>}</td>
                <td
                  className={cn(
                    "num text-right",
                    unit === "r" ? cn("font-semibold", toneFor(t.outcome)) : cn("text-fg-2", at.second),
                  )}
                >
                  {rMultiple(t.r)}
                </td>
                <td
                  className={cn(
                    "num text-right",
                    unit === "money" ? cn("font-semibold", toneFor(t.outcome)) : cn("text-fg-2", at.second),
                  )}
                >
                  {money(t.net, t.currency, { signed: true })}
                </td>
                <td className="w-9 text-right">
                  <button
                    type="button"
                    aria-label={`Edit ${t.symbol} trade`}
                    onClick={(e) => {
                      e.stopPropagation();
                      edit(t);
                    }}
                    className="rounded-md p-1.5 text-fg-3 transition-colors hover:bg-line hover:text-fg"
                  >
                    <Pencil size={13} aria-hidden />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shown < trades.length && (
        <div className="no-print flex items-center gap-3 border-t border-line px-4 py-3 text-[13px] text-fg-2">
          <Button onClick={() => startTransition(() => setShown(shown + PAGE))}>
            Show {Math.min(PAGE, trades.length - shown)} more
          </Button>
          {shown} of {trades.length} shown
        </div>
      )}
    </Panel>
  );
}

export function LogPage() {
  const { workspace, trades } = useView();
  const { openImport } = useDialogs();
  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  return (
    <>
      <HeaderBar title="Trade log" controls={ready} />
      {ready && workspace.trades.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        {ready && (
          <div className="no-print flex flex-wrap gap-2">
            <Button onClick={openImport}>
              <Upload size={15} aria-hidden />
              Import CSV
            </Button>
            <Button disabled={!trades.length} onClick={() => download("fillbook-trades.csv", writeTrades(trades))}>
              <Download size={15} aria-hidden />
              Export this view
            </Button>
          </div>
        )}
        {ready && <OpenPositions />}
        {/* No key: switching filters must not lose the sort or the page. */}
        {empty ?? <TradeTable trades={trades} />}
      </div>
    </>
  );
}
