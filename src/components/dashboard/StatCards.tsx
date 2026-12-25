import type { ReactNode } from "react";
import type { Metrics } from "../../lib/calc";
import { count, money, percent, ratio, rMultiple } from "../../lib/format";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { InfoTip, toneOf } from "../ui";
import { CountTo, HalfGauge, RatioBar, Ring, TickStrip } from "./gauges";

const PROFIT = "var(--profit)";
const LOSS = "var(--loss)";
const EVEN = "var(--even)";

function Stat({
  title,
  short,
  info,
  children,
  aside,
  footer,
  className,
}: {
  title: string;
  /** Used when the card is too narrow for the full title. */
  short?: string;
  info: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn("card @container/stat flex min-w-0 flex-col px-4 pt-3.5 pb-3.5", className)}
    >
      <div className="flex items-center gap-1.5">
        <h2 className="truncate text-[13px] font-medium text-fg-2">
          <span className={cn(short && "hidden @min-[11.5rem]/stat:inline")}>{title}</span>
          {short && <span className="@min-[11.5rem]/stat:hidden">{short}</span>}
        </h2>
        <InfoTip label={`How ${title} is calculated`}>{info}</InfoTip>
      </div>
      <div className="mt-1.5 flex min-h-12 items-center justify-between gap-3">
        <p className="num-hero text-[1.5rem] @min-[10rem]/stat:text-[1.875rem]">{children}</p>
        {aside}
      </div>
      <div className="mt-auto pt-2.5 text-[12px] text-fg-2">{footer}</div>
    </section>
  );
}

/** The sum behind a figure, with the numbers currently on screen. */
function Working({ children }: { children: ReactNode }) {
  return <p className="num mt-2.5 rounded-md bg-sunken px-2.5 py-1.5 text-fg">{children}</p>;
}

function Key({ color, value, label, short }: { color: string; value: string; label: string; short?: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className="size-1.5 shrink-0 rounded-[2px]" style={{ background: color }} aria-hidden />
      <span>
        <span className="font-medium text-fg">{value}</span>{" "}
        {short ? (
          <>
            <span className="@max-[14rem]/stat:hidden">{label}</span>
            <span className="@min-[14rem]/stat:hidden">{short}</span>
          </>
        ) : (
          label
        )}
      </span>
    </li>
  );
}

const Keys = ({ children }: { children: ReactNode }) => (
  <ul className="num flex flex-wrap justify-between gap-x-2.5 gap-y-1">{children}</ul>
);

export function StatCards({ metrics: m }: { metrics: Metrics }) {
  const { fmt, unit, currency, mixed, trades, prefs } = useView();
  const unitKey = `${unit}${currency}`;
  const band = `${prefs.breakevenBand}R`;
  const nan = (v: number | null) => v ?? NaN;

  // The same total in the other unit. Currencies are listed side by side, never summed.
  const other =
    unit === "money"
      ? rMultiple(m.r, { decimals: Math.abs(m.r) >= 10 ? 1 : 2 })
      : m.byCurrency.map((c) => money(c.net, c.currency, { signed: true, decimals: 0 })).join(", ");

  return (
    <div className="grid grid-cols-2 gap-3 @min-[40rem]/main:grid-cols-6 @min-[58rem]/main:grid-cols-5">
      <Stat
        title="Net P&L"
        className="col-span-2 @min-[40rem]/main:col-span-3 @min-[58rem]/main:col-span-1"
        info={
          <>
            <p>
              Every closed trade in view, after fees. Each one is (exit − entry) × size × point value − fees, counted
              on the day it closed.
            </p>
            {!mixed && (
              <Working>
                {count(m.count, "trade")}, {money(m.fees, currency)} in fees
              </Working>
            )}
          </>
        }
        footer={
          <div className="flex items-end justify-between gap-2">
            <p className="num min-w-0 truncate">
              <span className="font-medium text-fg">{other}</span>
              <span className="block text-fg-3 @min-[13rem]/stat:ml-1.5 @min-[13rem]/stat:inline">
                {count(m.count, "trade")}
              </span>
            </p>
            <TickStrip trades={trades} />
          </div>
        }
      >
        <span className={cn(toneOf(m.value), fmt.headline(m.value).length > 10 && "text-[0.8em]")}>
          <CountTo value={m.value} unitKey={unitKey} format={(v) => fmt.headline(v, m.value)} />
        </span>
      </Stat>

      <Stat
        title="Win rate"
        className="@min-[40rem]/main:col-span-3 @min-[58rem]/main:col-span-1"
        info={
          <>
            <p>
              Wins ÷ (wins + losses). Trades that finished within {band} of zero count as breakeven and are left out, so
              commission alone never turns a scratch into a loss.
            </p>
            {m.winRate !== null && (
              <Working>
                {m.wins} ÷ ({m.wins} + {m.losses}) = {percent(m.winRate)}
              </Working>
            )}
          </>
        }
        aside={
          <HalfGauge
            label={`${m.wins} won, ${m.evens} breakeven, ${m.losses} lost`}
            segments={[
              { value: m.wins, color: PROFIT },
              { value: m.evens, color: EVEN },
              { value: m.losses, color: LOSS },
            ]}
          />
        }
        footer={
          <Keys>
            <Key color={PROFIT} value={String(m.wins)} label="won" />
            <Key color={EVEN} value={String(m.evens)} label="breakeven" short="even" />
            <Key color={LOSS} value={String(m.losses)} label="lost" />
          </Keys>
        }
      >
        <CountTo value={nan(m.winRate)} format={(v) => percent(v)} />
      </Stat>

      <Stat
        title="Profit factor"
        className="@min-[40rem]/main:col-span-2 @min-[58rem]/main:col-span-1"
        info={
          <>
            <p>
              Gross profit ÷ gross loss: what the winners made for every 1 the losers gave back. It is infinite while
              there are no losers.
            </p>
            {m.profitFactor !== null && (
              <Working>
                {fmt.plain(m.grossProfit)} ÷ {fmt.plain(m.grossLoss)} = {ratio(m.profitFactor)}
              </Working>
            )}
            {m.evens > 0 && (
              <p className="mt-2.5">
                {count(m.evens, "breakeven trade")} sit outside both sides and add up to {fmt.full(m.scratch)}.
              </p>
            )}
          </>
        }
        aside={
          <Ring
            label={`${fmt.plain(m.grossProfit)} gross profit against ${fmt.plain(m.grossLoss)} gross loss`}
            segments={[
              { value: m.grossProfit, color: PROFIT },
              { value: m.grossLoss, color: LOSS },
            ]}
          />
        }
        footer={
          <Keys>
            <Key color={PROFIT} value={fmt.headline(m.grossProfit).replace("+", "")} label="profit" />
            <Key color={LOSS} value={fmt.headline(m.grossLoss).replace("+", "")} label="loss" />
          </Keys>
        }
      >
        <CountTo value={nan(m.profitFactor)} unitKey={unitKey} format={(v) => ratio(v)} />
      </Stat>

      <Stat
        title="Day win rate"
        className="@min-[40rem]/main:col-span-2 @min-[58rem]/main:col-span-1"
        info={
          <>
            <p>
              Winning days ÷ (winning + losing days), using each day's total. A day within {band} of zero
              {unit === "money" ? ", measured on that day's average risk," : ""} is breakeven and left out.
            </p>
            {m.dayWinRate !== null && (
              <Working>
                {m.dayWins} ÷ ({m.dayWins} + {m.dayLosses}) = {percent(m.dayWinRate)}
              </Working>
            )}
          </>
        }
        aside={
          <HalfGauge
            label={`${m.dayWins} winning days, ${m.dayEvens} breakeven, ${m.dayLosses} losing`}
            segments={[
              { value: m.dayWins, color: PROFIT },
              { value: m.dayEvens, color: EVEN },
              { value: m.dayLosses, color: LOSS },
            ]}
          />
        }
        footer={
          <Keys>
            <Key color={PROFIT} value={String(m.dayWins)} label="up" />
            <Key color={EVEN} value={String(m.dayEvens)} label="breakeven" short="even" />
            <Key color={LOSS} value={String(m.dayLosses)} label="down" />
          </Keys>
        }
      >
        <CountTo value={nan(m.dayWinRate)} format={(v) => percent(v)} />
      </Stat>

      <Stat
        title="Average win / average loss"
        short="Avg win / avg loss"
        className="@min-[40rem]/main:col-span-2 @min-[58rem]/main:col-span-1"
        info={
          <>
            <p>
              The mean winning trade ÷ the mean losing trade. Above 1.00, a typical win pays for more than one typical
              loss. Breakeven trades are left out.
            </p>
            {m.payoff !== null && (
              <Working>
                {fmt.plain(m.avgWin)} ÷ {fmt.plain(m.avgLoss)} = {ratio(m.payoff)}
              </Working>
            )}
          </>
        }
        footer={
          <div className="grid gap-1.5">
            <RatioBar left={m.avgWin} right={m.avgLoss} />
            <p className="num flex flex-wrap justify-between gap-x-2">
              <span>
                <span className="font-medium text-fg">{fmt.plain(m.avgWin)}</span> win
              </span>
              <span>
                <span className="font-medium text-fg">{fmt.plain(m.avgLoss)}</span> loss
              </span>
            </p>
          </div>
        }
      >
        <CountTo value={nan(m.payoff)} unitKey={unitKey} format={(v) => ratio(v)} />
      </Stat>
    </div>
  );
}
