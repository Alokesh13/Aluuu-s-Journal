import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDialogs } from "../components/forms/dialogs";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Button, Link, Panel, SideLabel, toneOf } from "../components/ui";
import { fullTypeLabel, isActive, statusLabel } from "../lib/account";
import { netOf, riskOf } from "../lib/calc";
import { fmtDayYear, fmtDuration, timeOf } from "../lib/dates";
import { OUTCOME_LABEL } from "../lib/filters";
import { money, plainNumber, price, rMultiple } from "../lib/format";
import { navigate } from "../lib/router";
import { actions } from "../lib/store";
import { toast } from "../lib/toast";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

const when = (t: string) => `${fmtDayYear(t.slice(0, 10))}, ${timeOf(t)}`;

export function TradePage({ id }: { id: string }) {
  const { workspace, href } = useView();
  const { openTrade } = useDialogs();
  const [confirming, setConfirming] = useState(false);
  const trade = workspace.trades.find((t) => t.id === id);
  const account = workspace.accounts.find((a) => a.id === trade?.accountId);

  if (!trade || !account) {
    return (
      <>
        <HeaderBar title="Trade" />
        <div className="grid justify-items-start gap-3 px-4 pt-6 @min-[60rem]/main:px-6">
          <p className="text-[16px] font-semibold">This trade is not in the open workspace.</p>
          <Link to={href("/log")} className="font-medium text-accent-text hover:underline">
            Go to the trade log
          </Link>
        </div>
      </>
    );
  }

  // The trader's own P&L is the number that was typed, and it wins. Prices are
  // only a fallback for trades recorded before a P&L could be entered, and a
  // trade with a typed P&L is closed even when no exit price was given.
  const net =
    trade.net !== undefined
      ? trade.net
      : trade.closedAt !== null && trade.exit !== null
        ? netOf(trade, trade.exit)
        : null;
  const risk = riskOf(trade, account);
  const rr =
    trade.takeProfit !== undefined && trade.stop !== null && Math.abs(trade.entry - trade.stop) > 0
      ? Math.abs(trade.takeProfit - trade.entry) / Math.abs(trade.entry - trade.stop)
      : null;
  const shots = trade.screenshots;
  const facts: [string, string][] = [
    [
      "Account",
      `${account.name} — ${fullTypeLabel(account)} (${account.currency})${
        isActive(account) ? "" : `, ${statusLabel(account).toLowerCase()}`
      }`,
    ],
    ["Setup", trade.setup],
    ["Opened", when(trade.openedAt)],
    ["Closed", trade.closedAt ? when(trade.closedAt) : "Still open"],
    ["Held", trade.closedAt ? fmtDuration(trade.openedAt, trade.closedAt) : "–"],
    ["Size", plainNumber(trade.quantity)],
    ["Entry", price(trade.entry)],
    ["Exit", trade.exit === null ? "–" : price(trade.exit)],
    ["Stop", trade.stop === null ? "None" : price(trade.stop)],
    ["Take profit", trade.takeProfit === undefined ? "–" : price(trade.takeProfit)],
    ["Planned R:R", rr ? `1 : ${rr.toFixed(2)}` : "–"],
    ["Result", trade.result ? OUTCOME_LABEL[trade.result] : trade.net !== undefined ? "From your P&L" : "From prices"],
    [
      "Net P&L",
      trade.net !== undefined ? "Entered by you" : trade.exit !== null ? "From the prices" : "Not entered yet",
    ],
    ["Fees", money(trade.fees, account.currency)],
    [
      "At risk",
      money(risk, account.currency) +
        (trade.riskPct !== undefined
          ? ` (${plainNumber(trade.riskPct)}% of the balance)`
          : trade.risk !== undefined
            ? " (entered by you)"
            : trade.stop === null
              ? " (account default)"
              : " (from the stop)"),
    ],
  ];

  return (
    <>
      <HeaderBar title={`${trade.symbol} trade`} />
      <div className="grid max-w-4xl gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <Link
          to={href("/log")}
          className="no-print inline-flex items-center gap-1.5 justify-self-start text-[13px] font-medium text-fg-2 hover:text-fg"
        >
          <ArrowLeft size={15} aria-hidden />
          Trade log
        </Link>
        <section className="card p-4 @min-[36rem]/main:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="flex items-center gap-2.5 text-[15px]">
                <span className="num font-semibold">{trade.symbol}</span>
                <SideLabel side={trade.side} />
              </p>
              {net === null ? (
                <p className="mt-2 text-[22px] font-semibold">Still open</p>
              ) : (
                <p className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className={cn("num-hero text-[2.125rem]", toneOf(net))}>
                    {money(net, account.currency, { signed: true })}
                  </span>
                  <span className="num text-[16px] text-fg-2">{rMultiple(net / risk)}</span>
                </p>
              )}
            </div>
            <div className="no-print flex flex-wrap gap-2">
              {confirming ? (
                <>
                  <Button
                    onClick={() => {
                      actions.deleteTrade(trade.id);
                      toast(`${trade.symbol} trade deleted.`);
                      navigate(href("/log"), { replace: true });
                    }}
                  >
                    Delete for good
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(false)}>
                    Keep it
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={() => openTrade({ trade })}>
                    <Pencil size={14} aria-hidden />
                    Edit
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(true)}>
                    <Trash2 size={14} aria-hidden />
                    Delete
                  </Button>
                </>
              )}
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-line pt-4 @min-[36rem]/main:grid-cols-3 @min-[54rem]/main:grid-cols-4">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-[12px] text-fg-3">{label}</dt>
                <dd className="num whitespace-normal">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        {(shots?.before || shots?.after || shots?.note) && (
          <Panel title="Screenshots">
            <div className="grid gap-3 px-4 pb-4 @min-[30rem]:grid-cols-2">
              {shots?.before && (
                <figure>
                  <img src={shots.before} alt="Chart before entry" className="w-full rounded-lg border border-line" />
                  <figcaption className="mt-1.5 text-[12px] text-fg-3">Before entry</figcaption>
                </figure>
              )}
              {shots?.after && (
                <figure>
                  <img src={shots.after} alt="Chart after exit" className="w-full rounded-lg border border-line" />
                  <figcaption className="mt-1.5 text-[12px] text-fg-3">After exit</figcaption>
                </figure>
              )}
              {shots?.note && (
                <figure>
                  <img src={shots.note} alt="Written note" className="w-full rounded-lg border border-line" />
                  <figcaption className="mt-1.5 text-[12px] text-fg-3">Written note</figcaption>
                </figure>
              )}
            </div>
          </Panel>
        )}
        <Panel title="Review">
          <div className="grid gap-3 px-4 pb-4">
            <p>{trade.followedPlan ? "Followed the plan." : "Did not follow the plan."}</p>
            {trade.mistakes.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {trade.mistakes.map((m) => (
                  <li key={m} className="rounded-md border border-line-strong px-2 py-0.5 text-[13px] text-fg-2">
                    {m}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-fg-2">No mistakes tagged.</p>
            )}
            {trade.feelings?.length ? (
              <ul className="flex flex-wrap gap-1.5">
                {trade.feelings.map((f) => (
                  <li key={f} className="rounded-md border border-line-strong px-2 py-0.5 text-[13px] text-fg-2">
                    {f}
                  </li>
                ))}
              </ul>
            ) : null}
            {trade.note && <p className="max-w-prose whitespace-pre-line text-fg-2">{trade.note}</p>}
            {trade.closedAt && (
              <Link
                to={href("/dashboard", { day: trade.closedAt.slice(0, 10) })}
                className="no-print justify-self-start font-medium text-accent-text hover:underline"
              >
                See the whole day
              </Link>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
