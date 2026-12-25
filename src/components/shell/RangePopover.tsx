import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { addDays, addMonths, fmtDay, fmtFull, fmtMonth, monthOf, monthWeeks, weekdays } from "../../lib/dates";
import { RANGE_PRESETS, RANGE_RESET } from "../../lib/filters";
import type { DayKey } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { buttonClass, IconButton, PopoverPanel } from "../ui";

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** Two clicks: one for the first day, one for the last, in either order. */
function RangeCalendar({ onPick }: { onPick: (from: DayKey, to: DayKey) => void }) {
  const { range, prefs, today, closed } = useView();
  const [month, setMonth] = useState(monthOf(range.to && range.to < today ? range.to : today));
  const [anchor, setAnchor] = useState<DayKey | null>(null);
  const [pointer, setPointer] = useState<DayKey | null>(null);
  const [focus, setFocus] = useState<DayKey | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const traded = useMemo(() => new Set(closed.map((t) => t.day)), [closed]);

  const a = anchor ?? range.from;
  const b = anchor ? (pointer ?? anchor) : range.to;
  const [lo, hi] = a && b ? (a <= b ? [a, b] : [b, a]) : [a, b];

  useEffect(() => {
    if (focus) grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, month]);

  const onKeyDown = (e: KeyboardEvent) => {
    const from = (e.target as HTMLElement).dataset.day;
    const step = ARROWS[e.key];
    if (!from || !step) return;
    e.preventDefault();
    const next = addDays(from, step);
    setMonth(monthOf(next));
    setFocus(next);
    setPointer(next);
  };
  const pick = (day: DayKey) => {
    if (!anchor) {
      setAnchor(day);
      setPointer(day);
      return;
    }
    setAnchor(null);
    onPick(anchor < day ? anchor : day, anchor < day ? day : anchor);
  };

  const weeks = monthWeeks(month, prefs.weekStart);
  const inMonth = weeks.flat().filter((d): d is DayKey => d !== null);
  const tabStop = [focus, anchor, range.to, today].find((d) => d && inMonth.includes(d)) ?? inMonth[0];

  return (
    <div className="w-[17.5rem] max-w-full">
      <div className="mb-2 flex items-center justify-between">
        <IconButton label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          <ChevronLeft size={16} aria-hidden />
        </IconButton>
        <p className="text-[13px] font-medium" aria-live="polite">
          {fmtMonth(month)}
        </p>
        <IconButton label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
          <ChevronRight size={16} aria-hidden />
        </IconButton>
      </div>
      <div ref={grid} onKeyDown={onKeyDown} onPointerLeave={() => anchor && setPointer(anchor)}>
        <div className="grid grid-cols-7 pb-1 text-center text-[11px] text-fg-3" aria-hidden>
          {weekdays(prefs.weekStart).map((d) => (
            <span key={d.index}>{d.short.slice(0, 2)}</span>
          ))}
        </div>
        {weeks.map((week, w) => (
          <div key={w} className="grid grid-cols-7">
            {week.map((day, i) => {
              if (!day) return <span key={i} />;
              const inside = lo && hi && day >= lo && day <= hi;
              const edge = day === lo || day === hi;
              return (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  tabIndex={day === tabStop ? 0 : -1}
                  aria-label={fmtFull(day)}
                  aria-pressed={!!inside}
                  onPointerEnter={() => anchor && setPointer(day)}
                  onClick={() => pick(day)}
                  className={cn(
                    "relative my-px h-8 text-[13px] text-fg-2 hover:text-fg pointer-coarse:h-10",
                    inside && "bg-accent-soft text-fg",
                    day === lo && "rounded-l-md",
                    day === hi && "rounded-r-md",
                    !inside && "rounded-md hover:bg-raised",
                    edge && "bg-accent font-medium text-on-accent hover:text-on-accent",
                    day === today && !edge && "font-semibold text-accent-text",
                  )}
                >
                  {Number(day.slice(8))}
                  {traded.has(day) && (
                    <span
                      className="absolute bottom-[3px] left-1/2 size-[3px] -translate-x-1/2 rounded-full bg-current opacity-60"
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-fg-3" aria-live="polite">
        {anchor ? `From ${fmtDay(anchor)}. Now pick the last day.` : "Or pick a first day. Dots mark days with trades."}
      </p>
    </div>
  );
}

export function RangePopover() {
  const { range, setParams } = useView();
  const [open, setOpen] = useState(false);
  return (
    <PopoverPanel
      label="Date range"
      open={open}
      onOpenChange={setOpen}
      className="@container w-[29rem]"
      trigger={
        <button type="button" className={buttonClass("outline", "min-w-0 flex-1 shrink @min-[47rem]/main:flex-none")}>
          <CalendarDays size={15} className="shrink-0 text-fg-3" aria-hidden />
          <span className="truncate">{range.label}</span>
          <ChevronDown size={14} className="shrink-0 text-fg-3" aria-hidden />
        </button>
      }
    >
      <div className="flex flex-col @min-[27rem]:flex-row">
        <ul className="grid shrink-0 grid-cols-2 content-start gap-0.5 border-b border-line p-1.5 @min-[27rem]:w-40 @min-[27rem]:grid-cols-1 @min-[27rem]:border-r @min-[27rem]:border-b-0">
          {RANGE_PRESETS.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                aria-current={range.id === p.id ? "true" : undefined}
                onClick={() => {
                  setOpen(false);
                  setParams({ range: p.id === "all" ? null : p.id, from: null, to: null, ...RANGE_RESET });
                }}
                className={cn(
                  "flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-left text-[13px] text-fg-2 hover:bg-raised hover:text-fg pointer-coarse:h-10",
                  range.id === p.id && "font-medium text-fg",
                )}
              >
                {p.label}
                {range.id === p.id && <Check size={14} className="text-accent-text" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
        <div className="grid flex-1 place-items-center p-3">
          <RangeCalendar
            onPick={(from, to) => {
              setOpen(false);
              setParams({ range: null, from, to, ...RANGE_RESET });
            }}
          />
        </div>
      </div>
    </PopoverPanel>
  );
}
