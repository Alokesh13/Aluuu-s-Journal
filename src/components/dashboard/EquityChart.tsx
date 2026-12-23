import { memo, useId, useMemo } from "react";
import { useSize } from "../../hooks";
import type { DayStat, Metrics } from "../../lib/calc";
import { fmtWeekdayDay } from "../../lib/dates";
import { useHover, type Hover } from "../../lib/hover";
import { dateTicks, niceTicks, paddedDomain } from "../../lib/scale";
import type { DayKey } from "../../lib/types";
import { useView } from "../../lib/view";
import { InfoTip, Panel } from "../ui";
import { Axes, ChartSurface, ChartTip, describe, frameOf } from "./chart";

type Model = ReturnType<typeof buildModel>;

function buildModel(days: DayStat[], width: number, height: number, format: (v: number) => string) {
  const totals = days.map((d) => d.total);
  const [lo, hi] = paddedDomain(totals);
  const yTicks = niceTicks(lo, hi, Math.max(2, Math.round(height / 58)));
  const frame = frameOf(width, height, yTicks.map(format));
  if (!frame) return null;
  const y = (v: number) => frame.top + ((hi - v) / (hi - lo)) * frame.h;
  // The line leaves zero at the left edge and reaches the right edge on the last day.
  const x = (i: number) => frame.left + ((i + 1) / days.length) * frame.w;
  const line = `M${x(-1)},${y(0)}${totals.map((v, i) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("")}`;
  return {
    frame,
    x,
    y,
    yTicks,
    xTicks: dateTicks(days.map((d) => d.key), frame.w),
    line,
    area: `${line}L${x(days.length - 1)},${y(0)}Z`,
    top: y(Math.max(0, ...totals)),
    zero: y(0),
    bottom: y(Math.min(0, ...totals)),
  };
}

const Plot = memo(function Plot({ model, format }: { model: NonNullable<Model>; format: (v: number) => string }) {
  const id = useId().replace(/[^\w-]/g, "");
  const { frame, zero, area, line, top, bottom } = model;
  const halves = [
    { key: "up", color: "var(--profit)", y: 0, height: zero, from: top, to: zero },
    { key: "down", color: "var(--loss)", y: zero, height: Math.max(0, frame.height - zero), from: bottom, to: zero },
  ];
  return (
    <svg viewBox={`0 0 ${frame.width} ${frame.height}`} className="absolute inset-0 size-full" aria-hidden>
      <defs>
        {halves.map((h) => (
          <g key={h.key}>
            {/* Strongest at the extreme, fading to nothing at the zero line. */}
            <linearGradient id={`${id}-${h.key}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={h.from} y2={h.to}>
              <stop offset="0" style={{ stopColor: h.color, stopOpacity: 0.34 }} />
              <stop offset="1" style={{ stopColor: h.color, stopOpacity: 0.02 }} />
            </linearGradient>
            <clipPath id={`${id}-${h.key}-clip`}>
              <rect x="0" y={h.y} width={frame.width} height={h.height} />
            </clipPath>
          </g>
        ))}
      </defs>
      <Axes frame={frame} yTicks={model.yTicks} xTicks={model.xTicks} x={model.x} y={model.y} format={format} />
      {halves.map((h) => (
        <g key={h.key} clipPath={`url(#${id}-${h.key}-clip)`}>
          <path d={area} fill={`url(#${id}-${h.key})`} />
          <path d={line} fill="none" stroke={h.color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
});

/** First and last trading day inside the highlighted span. */
function spanOf(days: DayStat[], h: Hover): [number, number] | null {
  let first = -1;
  let last = -1;
  for (let i = 0; i < days.length; i++) {
    if (days[i].key < h.from) continue;
    if (days[i].key > h.to) break;
    if (first < 0) first = i;
    last = i;
  }
  return last < 0 ? null : [first, last];
}

function Crosshair({ model, days }: { model: NonNullable<Model>; days: DayStat[] }) {
  const { fmt } = useView();
  const hover = useHover((h) => h);
  const span = hover && spanOf(days, hover);
  if (!hover || !span) return null;
  const [first, last] = span;
  const { frame, x, y } = model;
  const px = x(last);
  const day = days[last];
  const color = day.total < 0 ? "var(--loss)" : "var(--profit)";
  return (
    <>
      <svg viewBox={`0 0 ${frame.width} ${frame.height}`} className="no-print absolute inset-0 size-full" aria-hidden>
        {first !== last && (
          <rect x={x(first - 1)} y={frame.top} width={px - x(first - 1)} height={frame.h} fill="var(--fg)" opacity="0.07" />
        )}
        <g className="crosshair" style={{ transform: `translate(${px}px, 0px)` }}>
          <line y1={frame.top} y2={frame.top + frame.h} stroke="var(--fg-2)" strokeOpacity="0.75" />
        </g>
        <g className="crosshair" style={{ transform: `translate(${px}px, ${y(day.total)}px)` }}>
          <circle r="4.5" fill={color} stroke="var(--card)" strokeWidth="2" />
        </g>
      </svg>
      {hover.source === "equity" && (
        <ChartTip x={px} frame={frame} title={fmtWeekdayDay(day.key)} stat={day} periodLabel="This day" hint="open this day" fmt={fmt} />
      )}
    </>
  );
}

export function EquityChart({
  days,
  metrics,
  onOpenDay,
  className,
}: {
  days: DayStat[];
  metrics: Metrics;
  onOpenDay: (day: DayKey) => void;
  className?: string;
}) {
  const { fmt } = useView();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const model = useMemo(() => buildModel(days, width, height, fmt.axis), [days, width, height, fmt]);
  return (
    <Panel
      title="Cumulative P&L"
      className={className}
      info={
        <InfoTip label="How Cumulative P&L is calculated">
          <p>
            The running total of net P&L at the end of each trading day in view, starting from zero. Trades count on the
            day they closed. Days without a closed trade are skipped.
          </p>
        </InfoTip>
      }
      actions={
        <p className="num flex items-baseline gap-2 pr-1 whitespace-nowrap">
          <span className="text-[14px] font-semibold">{fmt.headline(days[days.length - 1].total)}</span>
          {metrics.drawdown > 0 && (
            <span className="hidden text-[12px] text-fg-3 @min-[30rem]/main:inline">
              drawdown {fmt.headline(-metrics.drawdown)}
            </span>
          )}
        </p>
      }
    >
      <div className="flex flex-1 flex-col px-2 pb-2">
        <div ref={ref} className="relative min-h-60 flex-1">
          {model && (
            <ChartSurface
              label={`Cumulative P&L, ending at ${fmt.full(days[days.length - 1].total)}. Use the left and right arrow keys to read each day and Enter to open it.`}
              size={days.length}
              indexAt={(px) => Math.round(((px - model.frame.left) / model.frame.w) * days.length) - 1}
              indexOf={(h) => spanOf(days, h)?.[1] ?? -1}
              hoverAt={(i) => ({ from: days[i].key, to: days[i].key, source: "equity" })}
              onOpen={(i) => onOpenDay(days[i].key)}
              speak={(i) => describe(fmtWeekdayDay(days[i].key), days[i], "This day", fmt)}
            >
              <Plot model={model} format={fmt.axis} />
              <Crosshair model={model} days={days} />
            </ChartSurface>
          )}
        </div>
      </div>
    </Panel>
  );
}
