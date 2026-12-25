import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { PeriodStat } from "../../lib/calc";
import { count, percent, type Fmt } from "../../lib/format";
import { getHover, setHover, type Hover } from "../../lib/hover";
import type { DateTick } from "../../lib/scale";
import { toneOf } from "../ui";

/** The plotting area inside a measured box. */
export interface Frame {
  width: number;
  height: number;
  left: number;
  top: number;
  w: number;
  h: number;
}

const TOP = 8;
const RIGHT = 14;
const BOTTOM = 25;
const CHAR = 5.7;

export function frameOf(width: number, height: number, yLabels: string[]): Frame | null {
  if (width < 80 || height < 80) return null;
  const left = Math.round(Math.max(...yLabels.map((l) => l.length), 2) * CHAR + 13);
  return { width, height, left, top: TOP, w: width - left - RIGHT, h: height - TOP - BOTTOM };
}

export function Axes({
  frame,
  yTicks,
  xTicks,
  y,
  x,
  format,
}: {
  frame: Frame;
  yTicks: number[];
  xTicks: DateTick[];
  y: (v: number) => number;
  x: (i: number) => number;
  format: (v: number) => string;
}) {
  const right = frame.left + frame.w;
  return (
    <g>
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={frame.left}
            x2={right}
            y1={y(t)}
            y2={y(t)}
            className={t === 0 ? "zero-line" : "grid-line"}
          />
          <text x={frame.left - 8} y={y(t)} dy="0.34em" textAnchor="end" className="tick">
            {format(t)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => {
        const px = x(t.index);
        const half = t.label.length * 2.9;
        const anchor = px + half > frame.width - 2 ? "end" : px - half < frame.left - 6 ? "start" : "middle";
        return (
          <text key={t.index} x={anchor === "end" ? frame.width - 2 : px} y={frame.height - 6} textAnchor={anchor} className="tick">
            {t.label}
          </text>
        );
      })}
    </g>
  );
}

const TIP_WIDTH = 176;

export function ChartTip({
  x,
  frame,
  title,
  stat,
  periodLabel,
  hint,
  fmt,
}: {
  x: number;
  frame: Frame;
  title: string;
  stat: PeriodStat;
  periodLabel: string;
  hint: string;
  fmt: Fmt;
}) {
  const roomRight = x + 14 + TIP_WIDTH <= frame.width;
  const left = Math.max(0, Math.min(frame.width - TIP_WIDTH, roomRight ? x + 14 : x - 14 - TIP_WIDTH));
  return (
    <div
      className="chart-tip no-print text-[12px]"
      style={{ width: TIP_WIDTH, transform: `translate3d(${left}px, ${frame.top}px, 0)` }}
    >
      <p className="mb-1.5 font-semibold">{title}</p>
      <dl className="num grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 [&>dd]:text-right [&>dt]:text-fg-3">
        <dt>Running total</dt>
        <dd className={`font-semibold ${toneOf(stat.total)}`}>{fmt.full(stat.total)}</dd>
        <dt>{periodLabel}</dt>
        <dd className={`font-semibold ${toneOf(stat.value)}`}>{fmt.full(stat.value)}</dd>
        <dt>Trades</dt>
        <dd>{stat.trades.length}</dd>
        <dt>Win rate</dt>
        <dd>{percent(stat.winRate, 0)}</dd>
      </dl>
      <p className="mt-1.5 border-t border-line pt-1.5 text-fg-3">
        <span className="pointer-coarse:hidden">Click</span>
        <span className="hidden pointer-coarse:inline">Tap again</span> to {hint}
      </p>
    </div>
  );
}

export const describe = (title: string, stat: PeriodStat, periodLabel: string, fmt: Fmt) =>
  `${title}. Running total ${fmt.full(stat.total)}. ${periodLabel} ${fmt.full(stat.value)}, ${count(stat.trades.length, "trade")}, win rate ${percent(stat.winRate, 0)}.`;

/**
 * Turns pointer, touch and keyboard input into the shared crosshair. A mouse
 * click opens straight away; on touch the first tap reads, the second opens.
 */
export function ChartSurface({
  label,
  size,
  indexAt,
  indexOf,
  hoverAt,
  onOpen,
  speak,
  children,
}: {
  label: string;
  size: number;
  indexAt: (px: number) => number;
  indexOf: (hover: Hover) => number;
  hoverAt: (index: number) => Hover;
  onOpen: (index: number) => void;
  speak: (index: number) => string;
  children: ReactNode;
}) {
  const armed = useRef(true);
  const [spoken, setSpoken] = useState("");
  const clamp = (i: number) => Math.min(size - 1, Math.max(0, i));
  const under = (e: { clientX: number; currentTarget: Element }) =>
    clamp(indexAt(e.clientX - e.currentTarget.getBoundingClientRect().left));
  const lit = () => {
    const h = getHover();
    return h ? indexOf(h) : -1;
  };

  const onPointerDown = (e: PointerEvent) => {
    const i = under(e);
    armed.current = e.pointerType === "mouse" || lit() === i;
    setHover(hoverAt(i));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = lit();
    const next: Record<string, number> = {
      ArrowLeft: from < 0 ? size - 1 : from - 1,
      ArrowRight: from < 0 ? size - 1 : from + 1,
      Home: 0,
      End: size - 1,
    };
    if (e.key in next) {
      e.preventDefault();
      const i = clamp(next[e.key]);
      setHover(hoverAt(i));
      setSpoken(speak(i));
    } else if ((e.key === "Enter" || e.key === " ") && from >= 0) {
      e.preventDefault();
      onOpen(from);
    } else if (e.key === "Escape") setHover(null);
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={label}
      // Entering counts too: a fast jump between charts can arrive without a move.
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(hoverAt(under(e)))}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => setHover(hoverAt(under(e)))}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
      onClick={(e) => armed.current && onOpen(under(e))}
      onKeyDown={onKeyDown}
      onBlur={() => setHover(null)}
      className="absolute inset-0 cursor-pointer touch-pan-y rounded-lg select-none"
    >
      {children}
      <p className="sr-only" aria-live="polite">
        {spoken}
      </p>
    </div>
  );
}
