import { ChevronLeft, ChevronRight, NotebookPen, Plus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { gradeDay, tally, type ClosedTrade } from "../../lib/calc";
import { fmtDay, fmtDuration, fmtFull, isDayKey, timeOf } from "../../lib/dates";
import { count, money, percent, rMultiple } from "../../lib/format";
import { closeOverlay, toUrl, withChanges } from "../../lib/router";
import type { DayKey } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { useDialogs } from "../forms/dialogs";
import { Button, buttonClass, GradeBadge, IconButton, InfoTip, Link, Sheet, SideLabel, toneFor, toneOf } from "../ui";
import { GradeRule } from "./MonthCalendar";

function Meter({ label, detail, score }: { label: string; detail: string; score: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-[13px]">
        <span className="font-medium">{label}</span>
        <span className="num text-[12px] text-fg-3">
          {detail} <span className="ml-1.5 text-[13px] font-semibold text-fg">{Math.round(score)}</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-[3px] bg-track" aria-hidden>
        <div className="morph h-full rounded-[3px] bg-accent" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function TradeRow({ trade: t }: { trade: ClosedTrade }) {
  const { href } = useView();
  const overnight = t.openedAt.slice(0, 10) !== t.day;
  return (
    <li>
      <Link
        to={href(`/trade/${t.id}`)}
        className="-mx-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 rounded-lg px-2 py-2.5 hover:bg-raised"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="num font-semibold">{t.symbol}</span>
          <SideLabel side={t.side} className="text-[13px]" />
          <span className="truncate text-[13px] text-fg-2">{t.setup}</span>
        </span>
        <span className={cn("num text-right font-semibold", toneFor(t.outcome))}>
          {money(t.net, t.currency, { signed: true })}
        </span>
        <span className="num text-[12px] text-fg-3">
          {overnight && `${fmtDay(t.openedAt.slice(0, 10))}, `}
          {timeOf(t.openedAt)} to {timeOf(t.closedAt)}, {fmtDuration(t.openedAt, t.closedAt)}
        </span>
        <span className="num text-right text-[12px] text-fg-2">{rMultiple(t.r)}</span>
        {(t.mistakes.length > 0 || !t.followedPlan) && (
          <span className="col-span-2 mt-1 flex flex-wrap gap-1.5">
            {[...(t.followedPlan ? [] : ["Off plan"]), ...t.mistakes].map((m) => (
              <span key={m} className="rounded-[5px] border border-line-strong px-1.5 py-px text-[12px] text-fg-2">
                {m}
              </span>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}

function DayContent({ day }: { day: DayKey }) {
  const { trades, accountTrades, basis, unit, fmt, workspace, currencies, currency, mixed } = useView();
  const [everything, setEverything] = useState(false);
  const inView = useMemo(() => trades.filter((t) => t.day === day), [trades, day]);
  const closed = useMemo(() => accountTrades.filter((t) => t.day === day), [accountTrades, day]);
  const hidden = closed.length - inView.length;
  const list = everything ? closed : inView;
  const stat = useMemo(() => tally(list, basis), [list, basis]);
  const grade = useMemo(() => gradeDay(list), [list]);
  const entry = workspace.journal[day];

  const clean = list.filter((t) => t.followedPlan && !t.mistakes.length).length;
  const slipped = list.filter((t) => t.followedPlan && t.mistakes.length).length;
  const off = list.length - clean - slipped;
  const execution = [`${clean} clean`, slipped && `${slipped} with a mistake`, off && `${off} off plan`]
    .filter(Boolean)
    .join(", ");
  const money2 = mixed
    ? currencies
        .map((c) => ({ c, net: list.filter((t) => t.currency === c).reduce((acc, t) => acc + t.net, 0) }))
        .filter(({ c }) => list.some((t) => t.currency === c))
        .map(({ c, net }) => money(net, c, { signed: true }))
        .join(", ")
    : money(
        list.reduce((acc, t) => acc + t.net, 0),
        currency,
        { signed: true },
      );

  return (
    <div className="grid gap-5">
      {list.length > 0 && (
        <section aria-label="Day summary">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[13px] text-fg-2">Net P&L</p>
              <p className={cn("num-hero mt-1.5 text-[1.875rem]", toneOf(stat.value))}>{fmt.full(stat.value)}</p>
              <p className="num mt-2 text-[13px] text-fg-2">
                {unit === "money" ? rMultiple(stat.r) : money2}, {count(list.length, "trade")},{" "}
                {stat.winRate === null ? "no decided trades" : `${percent(stat.winRate, 0)} win rate`}
              </p>
            </div>
            <div className="text-right">
              <p className="flex items-center justify-end gap-1.5 text-[13px] text-fg-2">
                Grade
                <InfoTip label="How days are graded">
                  <GradeRule />
                </InfoTip>
              </p>
              <GradeBadge letter={grade.letter} className="mt-1 h-9 min-w-12 rounded-lg text-[20px]" />
              <p className="num mt-1.5 text-[12px] text-fg-3">{grade.score} / 100</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3">
            <Meter label="Result" detail={rMultiple(stat.r)} score={grade.result} />
            <Meter label="Execution" detail={execution} score={grade.execution} />
          </div>
        </section>
      )}

      <section aria-labelledby="day-trades">
        <h3 id="day-trades" className="text-[13px] font-semibold">
          {closed.length === 0 ? "No trades closed this day" : "Trades closed"}
        </h3>
        {list.length > 0 && (
          <ul className="mt-1 divide-y divide-line">
            {list.map((t) => (
              <TradeRow key={t.id} trade={t} />
            ))}
          </ul>
        )}
        {hidden > 0 && (
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[13px] text-fg-2">
            {everything
              ? `Including ${count(hidden, "trade")} your filters leave out.`
              : `${count(hidden, "more trade", "more trades")} closed this day, hidden by your filters.`}
            <button
              type="button"
              onClick={() => setEverything(!everything)}
              className="font-medium text-accent-text hover:underline"
            >
              {everything ? "Hide" : "Show"}
            </button>
          </p>
        )}
      </section>

      <section aria-labelledby="day-journal" className="border-t border-line pt-4">
        <h3 id="day-journal" className="text-[13px] font-semibold">
          Journal
        </h3>
        {entry ? (
          <>
            <dl className="mt-2.5 grid grid-cols-3 gap-3">
              {[
                ["Bias", entry.bias],
                ["Emotion", entry.emotion],
                ["Discipline", `${entry.discipline} / 10`],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[12px] text-fg-3">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {[
              ["Analysis", entry.analysis],
              ["Lessons", entry.lessons],
            ].map(
              ([label, value]) =>
                value && (
                  <div key={label} className="mt-3.5">
                    <h4 className="text-[12px] text-fg-3">{label}</h4>
                    <p className="mt-0.5 leading-relaxed whitespace-pre-line text-pretty">{value}</p>
                  </div>
                ),
            )}
          </>
        ) : (
          <p className="mt-1.5 text-[13px] text-fg-2">Nothing written for this day yet.</p>
        )}
      </section>
    </div>
  );
}

export function DayPanel() {
  const { path, params, trades, workspace, href, setParams } = useView();
  const { openTrade } = useDialogs();
  const raw = params.get("day");
  const open = isDayKey(raw);
  // The last day stays rendered while the panel slides out.
  const held = useRef<DayKey | null>(null);
  if (open) held.current = raw;
  const day = held.current;

  const [before, after] = useMemo(() => {
    if (!day) return [null, null];
    let prev: DayKey | null = null;
    let next: DayKey | null = null;
    for (const t of trades) {
      if (t.day < day) prev = t.day;
      else if (t.day > day) {
        next = t.day;
        break;
      }
    }
    return [prev, next];
  }, [trades, day]);

  if (!day) return null;
  const step = (to: DayKey | null, label: string, Icon: typeof ChevronLeft) => (
    <IconButton label={label} disabled={!to} onClick={() => setParams({ day: to }, { replace: true })}>
      <Icon size={17} aria-hidden />
    </IconButton>
  );
  return (
    <Sheet
      open={open}
      onClose={() => closeOverlay(toUrl(path, withChanges(params, { day: null })))}
      title={fmtFull(day)}
      actions={
        <div className="flex">
          {step(before, "Previous trading day", ChevronLeft)}
          {step(after, "Next trading day", ChevronRight)}
        </div>
      }
      footer={
        <>
          <Link to={href("/journal", { day })} className={buttonClass("outline")}>
            <NotebookPen size={15} aria-hidden />
            {workspace.journal[day] ? "Open journal" : "Write journal"}
          </Link>
          <Button variant="primary" onClick={() => openTrade({ day })}>
            <Plus size={15} aria-hidden />
            Add trade
          </Button>
        </>
      }
    >
      <DayContent key={day} day={day} />
    </Sheet>
  );
}
