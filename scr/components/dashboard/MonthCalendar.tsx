import { ChevronLeft, ChevronRight } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { GRADE_STEPS, type DayStat } from "../../lib/calc";
import {
  addDays,
  addMonths,
  fmtFull,
  fmtMonth,
  isMonthKey,
  isWeekend,
  monthOf,
  monthWeeks,
  weekdays,
} from "../../lib/dates";
import { inRange } from "../../lib/filters";
import { count, type Fmt } from "../../lib/format";
import { setHover, useHover } from "../../lib/hover";
import type { DayKey, MonthKey } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Button, GradeBadge, IconButton, InfoTip, Panel, toneOf } from "../ui";

export function GradeRule() {
  return (
    <>
      <p>
        Half the grade is the day's result in R: +3R scores 100 and −3R scores 0. The other half is execution. A trade
        that followed the plan with no mistakes earns full credit, a planned trade with a mistake earns half, and
        anything off plan earns none.
      </p>
      <ul className="num mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-[12px]">
        {GRADE_STEPS.map(([letter, from]) => (
          <li key={letter} className="flex items-center gap-1.5">
            <GradeBadge letter={letter} />
            {letter === "F" ? "below 35" : `from ${from}`}
          </li>
        ))}
      </ul>
      <p className="mt-2.5">A disciplined losing day can still earn a B.</p>
    </>
  );
}

/** Lightest for a small result, deepest for the biggest day of the month. */
function tint(stat: DayStat | undefined, max: number): string {
  if (!stat) return "transparent";
  if (stat.outcome === "even" || !max) return "var(--raised)";
  const depth = 10 + 34 * (Math.abs(stat.value) / max);
  return `color-mix(in oklab, ${stat.value > 0 ? "var(--profit)" : "var(--loss)"} ${depth.toFixed(1)}%, var(--card))`;
}

const DayCell = memo(function DayCell({
  day,
  stat,
  entry,
  background,
  today,
  muted,
  future,
  slim,
  tabStop,
  fmt,
  onOpen,
}: {
  day: DayKey;
  stat: DayStat | undefined;
  entry: boolean;
  background: string;
  today: boolean;
  muted: boolean;
  future: boolean;
  slim: boolean;
  tabStop: boolean;
  fmt: Fmt;
  onOpen: (day: DayKey) => void;
}) {
  const lit = useHover((h) => !!h && day >= h.from && day <= h.to);
  const spoken = [
    fmtFull(day),
    today && "today",
    stat ? `${fmt.full(stat.value)}, ${count(stat.trades.length, "trade")}, grade ${stat.grade.letter}` : "no trades",
    entry && "journal entry",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <button
      type="button"
      data-day={day}
      data-today={today || undefined}
      data-lit={lit || undefined}
      data-slim={slim || undefined}
      disabled={future}
      tabIndex={tabStop ? 0 : -1}
      aria-label={spoken}
      onClick={() => onOpen(day)}
      onPointerEnter={() => stat && setHover({ from: day, to: day, source: "calendar" })}
      onPointerLeave={() => stat && setHover(null)}
      className="cal-cell h-full w-full"
      style={{ background }}
    >
      <span className={cn("flex items-start gap-1", slim ? "justify-center" : "justify-between")}>
        <span className={cn("flex items-center gap-1", slim && "flex-col")}>
          <span
            className={cn(
              "num text-[12px] leading-4",
              today ? "font-semibold text-accent-text" : stat ? "text-fg" : "text-fg-3",
              muted && "opacity-55",
            )}
          >
            {Number(day.slice(8))}
          </span>
          {entry && <span className="cal-dot size-[5px] rounded-full bg-accent-text" />}
        </span>
        {stat && !slim && <GradeBadge letter={stat.grade.letter} />}
      </span>
      {stat && !slim && (
        <span className="block min-w-0">
          <span className="num-tight block truncate text-[13px] leading-4 font-semibold">{fmt.compact(stat.value)}</span>
          <span className="cal-count num-tight truncate text-[11px] leading-[14px] text-fg/88">
            {count(stat.trades.length, "trade")}
          </span>
        </span>
      )}
    </button>
  );
});

/**
 * While the pointer rests on a chart, the calendar turns to that month so the
 * highlighted date is always visible, then returns to the month you left it on.
 */
function usePreview(base: MonthKey, days: DayStat[]): MonthKey | null {
  const hovered = useHover((h) => {
    if (!h || h.source === "calendar") return null;
    for (let i = days.length - 1; i >= 0; i--) if (days[i].key <= h.to) return monthOf(days[i].key);
    return null;
  });
  const [preview, setPreview] = useState<MonthKey | null>(null);
  useEffect(() => {
    const next = hovered && hovered !== base ? hovered : null;
    const timer = window.setTimeout(() => setPreview(next), next ? 130 : 220);
    return () => window.clearTimeout(timer);
  }, [hovered, base]);
  return preview;
}

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export function MonthCalendar({
  days,
  onOpenDay,
  className,
}: {
  days: DayStat[];
  onOpenDay: (day: DayKey) => void;
  className?: string;
}) {
  const { params, prefs, today, range, workspace, fmt, setParams } = useView();
  const byDay = useMemo(() => new Map(days.map((d) => [d.key, d])), [days]);
  const latest = days.length ? monthOf(days[days.length - 1].key) : monthOf(today);
  const chosen = params.get("month");
  const base = isMonthKey(chosen) ? chosen : latest;
  const month = usePreview(base, days) ?? base;
  const go = (m: MonthKey) => setParams({ month: m === latest ? null : m }, { replace: true });

  const weeks = useMemo(() => monthWeeks(month, prefs.weekStart), [month, prefs.weekStart]);
  const traded = weeks.flat().flatMap((d) => (d && byDay.get(d)) || []);
  const max = Math.max(0, ...traded.map((d) => Math.abs(d.value)));
  const total = traded.reduce((acc, d) => acc + d.value, 0);
  const trades = traded.reduce((acc, d) => acc + d.trades.length, 0);
  const quietWeekend = !traded.some((d) => isWeekend(d.key));
  const names = weekdays(prefs.weekStart);
  const columns = names
    .map((d) => (d.weekend && quietWeekend ? "minmax(0,0.4fr)" : "minmax(0,1fr)"))
    .join(" ");

  const inMonth = weeks.flat().filter((d): d is DayKey => d !== null && d <= today);
  const tabStop = traded.length ? traded[traded.length - 1].key : inMonth[inMonth.length - 1];

  const grid = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<DayKey | null>(null);

  // Focus lands after the month has been re-rendered for a step across its edge.
  useEffect(() => {
    if (!pending) return;
    const target = grid.current?.querySelector<HTMLElement>(`[data-day="${pending}"]`);
    // A future day is not openable, so focus falls back to the grid rather than nowhere.
    if (target && !(target instanceof HTMLButtonElement && target.disabled)) target.focus();
    else grid.current?.focus();
    setPending(null);
  }, [pending, month]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = ARROWS[e.key];
    // From the grid itself, start at the day the tab order lands on.
    const from = (e.target as HTMLElement).dataset.day ?? tabStop;
    if (!step || !from) return;
    e.preventDefault();
    const next = addDays(from, step);
    if (monthOf(next) !== month) {
      go(monthOf(next));
      setPending(next);
      return;
    }
    e.currentTarget.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  };

  return (
    <Panel
      title={
        <>
          Trading calendar <span className="sr-only">{fmtMonth(month)}</span>
        </>
      }
      className={cn("@container/calendar", className)}
      info={
        <InfoTip label="How days are graded">
          <GradeRule />
        </InfoTip>
      }
      actions={
        <div className="flex items-center gap-1">
          {trades > 0 && (
            <p className="num mr-2 hidden text-[13px] text-fg-2 @min-[27rem]/calendar:block">
              <span className={cn("font-semibold", toneOf(total))}>{fmt.headline(total)}</span>{" "}
              <span className="hidden text-fg-3 @min-[34rem]/calendar:inline">{count(trades, "trade")}</span>
            </p>
          )}
          {base !== latest && (
            <Button variant="ghost" className="no-print h-8 px-2.5 text-accent-text" onClick={() => go(latest)}>
              Latest
            </Button>
          )}
          <IconButton label="Previous month" className="no-print" onClick={() => go(addMonths(month, -1))}>
            <ChevronLeft size={17} aria-hidden />
          </IconButton>
          <span className="num px-1 text-[13px] font-medium whitespace-nowrap" aria-hidden>
            {fmtMonth(month)}
          </span>
          <IconButton
            label="Next month"
            className="no-print"
            disabled={month >= monthOf(today)}
            onClick={() => go(addMonths(month, 1))}
          >
            <ChevronRight size={17} aria-hidden />
          </IconButton>
        </div>
      }
    >
      <div className="cal flex min-h-[26rem] flex-1 flex-col px-3 pb-3">
        <div
          ref={grid}
          role="grid"
          tabIndex={0}
          aria-label={fmtMonth(month)}
          onKeyDown={onKeyDown}
          className="flex flex-1 flex-col gap-1"
          style={{ "--cal-days": columns } as CSSProperties}
        >
          <div role="row" className="cal-row pb-0.5 text-[11px] text-fg-3">
            {names.map((d) => (
              <span key={d.index} role="columnheader" aria-label={d.long} className={cn("num-tight truncate", d.weekend && quietWeekend ? "text-center" : "pl-[7px]")}>
                {d.weekend && quietWeekend ? (
                  <>
                    <span className="@max-[34rem]/calendar:hidden">{d.short}</span>
                    <span className="@min-[34rem]/calendar:hidden">{d.short.slice(0, 1)}</span>
                  </>
                ) : (
                  d.short
                )}
              </span>
            ))}
            <span role="columnheader" className="cal-week num-tight justify-end pr-1">
              Week
            </span>
          </div>
          {weeks.map((week, w) => {
            const active = week.flatMap((d) => (d && byDay.get(d)) || []);
            const sum = active.reduce((acc, d) => acc + d.value, 0);
            const n = active.reduce((acc, d) => acc + d.trades.length, 0);
            return (
              <div key={w} role="row" className="cal-row min-h-[3.25rem] flex-1">
                {week.map((day, i) => (
                  <div key={i} role="gridcell" className="min-w-0">
                    {day && (
                      <DayCell
                        day={day}
                        stat={byDay.get(day)}
                        entry={!!workspace.journal[day]}
                        background={tint(byDay.get(day), max)}
                        today={day === today}
                        muted={day > today || !inRange(day, range)}
                        future={day > today}
                        slim={quietWeekend && names[i].weekend}
                        tabStop={day === tabStop}
                        fmt={fmt}
                        onOpen={onOpenDay}
                      />
                    )}
                  </div>
                ))}
                <div
                  role="gridcell"
                  aria-label={n ? `Week total ${fmt.full(sum)}, ${count(n, "trade")}` : "No trades this week"}
                  className="cal-week min-w-0 flex-col items-end justify-center pr-1"
                >
                  <span className="num-tight text-[11px] leading-[14px] text-fg-3">Week {w + 1}</span>
                  {n > 0 ? (
                    <>
                      <span className={cn("num-tight text-[13px] leading-4 font-semibold", toneOf(sum))}>
                        {fmt.compact(sum)}
                      </span>
                      <span className="num-tight text-[11px] text-fg-3">{count(n, "trade")}</span>
                    </>
                  ) : (
                    <span className="text-[12px] text-fg-3">–</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}
