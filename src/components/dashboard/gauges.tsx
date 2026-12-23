import type { ReactNode } from "react";
import { useCountUp } from "../../hooks";
import type { ClosedTrade } from "../../lib/calc";
import { count } from "../../lib/format";
import { InfinityGlyph } from "../ui";

export interface Segment {
  value: number;
  color: string;
}

/** Dash offsets for arcs drawn on a path whose length is normalised to 100. */
function dashes(segments: Segment[], gap: number, closed: boolean) {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const visible = segments.filter((s) => s.value > 0).length;
  let start = 0;
  return segments.map((s) => {
    const length = total > 0 ? (Math.max(0, s.value) / total) * 100 : 0;
    const end = start + length;
    // A closed ring has a gap at every join. An open arc has none at its two ends.
    const before = visible > 1 && (closed || start > 0) ? gap / 2 : 0;
    const after = visible > 1 && (closed || end < 99.99) ? gap / 2 : 0;
    const arc = { color: s.color, dash: `${Math.max(0, length - before - after)} 200`, offset: -(start + before) };
    start = end;
    return arc;
  });
}

/** Half circle, filled left to right. */
export function HalfGauge({ segments, label }: { segments: Segment[]; label: string }) {
  const arc = "M7 45 A38 38 0 0 1 83 45";
  return (
    <svg viewBox="0 0 90 48" className="w-[5.5rem] min-w-14 shrink" role="img" aria-label={label}>
      <path d={arc} fill="none" stroke="var(--track)" strokeWidth="8" />
      {dashes(segments, 2.2, false).map((s, i) => (
        <path
          key={i}
          d={arc}
          fill="none"
          stroke={s.color}
          strokeWidth="8"
          pathLength={100}
          strokeDasharray={s.dash}
          strokeDashoffset={s.offset}
          className="arc"
        />
      ))}
    </svg>
  );
}

export function Ring({ segments, label }: { segments: Segment[]; label: string }) {
  return (
    <svg viewBox="0 0 48 48" className="size-12 shrink-0" role="img" aria-label={label}>
      <circle cx="24" cy="24" r="19.5" fill="none" stroke="var(--track)" strokeWidth="8" />
      <g transform="rotate(-90 24 24)">
        {dashes(segments, 2.4, true).map((s, i) => (
          <circle
            key={i}
            cx="24"
            cy="24"
            r="19.5"
            fill="none"
            stroke={s.color}
            strokeWidth="8"
            pathLength={100}
            strokeDasharray={s.dash}
            strokeDashoffset={s.offset}
            className="arc"
          />
        ))}
      </g>
    </svg>
  );
}

const SLOTS = 12;

/** The last twelve trades, oldest on the left: above the line won, below it lost. */
export function TickStrip({ trades }: { trades: ClosedTrade[] }) {
  const last = trades.slice(-SLOTS);
  const n = { win: 0, even: 0, loss: 0 };
  last.forEach((t) => n[t.outcome]++);
  const label = `Last ${count(last.length, "trade")}: ${n.win} won, ${n.even} breakeven, ${n.loss} lost`;
  return (
    <svg viewBox="0 0 70 20" className="h-5 w-[4.375rem] shrink-0" role="img" aria-label={label}>
      <title>{label}</title>
      <rect y="9.5" width="70" height="1" fill="var(--line-strong)" />
      {last.map((t, i) => {
        const x = (SLOTS - last.length + i) * 6;
        if (t.outcome === "even")
          return <rect key={t.id} x={x} y="8.5" width="4" height="3" rx="1" fill="var(--even)" />;
        const win = t.outcome === "win";
        return (
          <rect
            key={t.id}
            x={x}
            y={win ? 1 : 11}
            width="4"
            height="8"
            rx="1"
            fill={win ? "var(--profit)" : "var(--loss)"}
          />
        );
      })}
    </svg>
  );
}

/** Two amounts drawn to scale against each other. */
export function RatioBar({ left, right }: { left: number; right: number }) {
  const total = left + right;
  const share = total > 0 ? (left / total) * 100 : 50;
  return (
    <div className="flex h-2 gap-[3px]" aria-hidden>
      {left > 0 && <span className="morph rounded-[3px] bg-profit" style={{ width: `${share}%` }} />}
      {right > 0 && <span className="min-w-0 flex-1 rounded-[3px] bg-loss" />}
      {total === 0 && <span className="flex-1 rounded-[3px] bg-track" />}
    </div>
  );
}

/** A figure that counts to its new value. Screen readers only get the final one. */
export function CountTo({
  value,
  unitKey = "",
  format,
}: {
  /** NaN means there is nothing to report yet. */
  value: number;
  unitKey?: string;
  format: (v: number) => string;
}) {
  const shown = useCountUp(value, unitKey);
  const draw = (v: number): ReactNode => (Number.isNaN(v) ? "–" : v === Infinity ? <InfinityGlyph /> : format(v));
  return (
    <>
      <span aria-hidden>{draw(shown)}</span>
      <span className="sr-only">
        {Number.isNaN(value) ? "Not available" : value === Infinity ? "Infinite" : format(value)}
      </span>
    </>
  );
}
