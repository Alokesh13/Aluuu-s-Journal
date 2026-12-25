import { memo, useMemo, type ReactNode } from "react";
import { useSize } from "../../hooks";
import type { PeriodStat } from "../../lib/calc";
import { fmtMonth, fmtSpan, fmtWeekdayDay } from "../../lib/dates";
import { useHover, type Hover } from "../../lib/hover";
import { dateTicks, niceTicks, paddedDomain } from "../../lib/scale";
import type { BarMode } from "../../lib/types";
import { useView } from "../../lib/view";
import { InfoTip, Panel, Segmented } from "../ui";
import { Axes, ChartSurface, ChartTip, describe, frameOf } from "./chart";

const TITLE: Record<BarMode, string> = { day: "Daily P&L", week: "Weekly P&L", month: "Monthly P&L" };
const PERIOD: Record<BarMode, string> = { day: "This day", week: "This week", month: "This month" };
const HINT: Record<BarMode, string> = {
  day: "open this day",
  week: "show only this week",
  month: "show only this month",
};
const MAX_BAR = 34;

type Model = ReturnType<typeof buildModel>;

function buildModel(
  periods: PeriodStat[],
  mode: BarMode,
  width: number,
  height: number,
  format: (v: number) => string,
) {
  const [lo, hi] = paddedDomain(periods.map((p) => p.value));
  const yTicks = niceTicks(lo, hi, Math.max(2, Math.round(height / 58)));
  const frame = frameOf(width, height, yTicks.map(format));
  if (!frame) return null;
  const y = (v: number) => frame.top + ((hi - v) / (hi - lo)) * frame.h;
  const step = frame.w / periods.length;
  const bar = Math.max(1.5, Math.min(MAX_BAR, step * 0.7));
  const center = (i: number) => frame.left + (i + 0.5) * step;
  const zero = y(0);
  return {
    frame,
    y,
    step,
    center,
    zero,
    yTicks,
    xTicks: dateTicks(periods.map((p) => p.from), frame.w, mode),
    rects: periods.map((p, i) => {
      const edge = y(p.value);
      const h = p.value === 0 ? 0 : Math.max(1, Math.abs(edge - zero));
      return { key: p.key, x: center(i) - bar / 2, y: p.value >= 0 ? zero - h : zero, width: bar, height: h, up: p.value >= 0 };
    }),
  };
}

/** The crosshair marks a moment, so a hovered day lights the bar that contains it. */
const barFor = (periods: PeriodStat[], h: Hover) => periods.findIndex((p) => h.to >= p.from && h.to <= p.to);

const Bars = memo(function Bars({ model }: { model: NonNullable<Model> }) {
  return (
    <>
      {model.rects.map((r) => (
        <rect
          key={r.key}
          x={r.x}
          y={r.y}
          width={r.width}
          height={r.height}
          rx={Math.min(2, r.width / 4)}
          fill={r.up ? "var(--profit)" : "var(--loss)"}
          className="bar"
          style={{ transformOrigin: `0px ${model.zero}px` }}
        />
      ))}
    </>
  );
});

/** Fades the field so the highlighted bar stands out, without redrawing any bar. */
function Dim({ periods, children }: { periods: PeriodStat[]; children: ReactNode }) {
  const active = useHover((h) => !!h && barFor(periods, h) >= 0);
  return (
    <g className="bars" opacity={active ? 0.4 : 1}>
      {children}
    </g>
  );
}

function titleOf(p: PeriodStat, mode: BarMode) {
  return mode === "day" ? fmtWeekdayDay(p.from) : mode === "week" ? fmtSpan(p.from, p.to) : fmtMonth(p.key);
}

function Highlight({ model, periods, mode }: { model: NonNullable<Model>; periods: PeriodStat[]; mode: BarMode }) {
  const { fmt } = useView();
  const hover = useHover((h) => h);
  const i = hover ? barFor(periods, hover) : -1;
  if (!hover || i < 0) return null;
  const { frame, step, center } = model;
  const rect = model.rects[i];
  const band = Math.max(step, 6);
  return (
    <>
      <svg viewBox={`0 0 ${frame.width} ${frame.height}`} className="no-print absolute inset-0 size-full" aria-hidden>
        <g className="crosshair" style={{ transform: `translate(${center(i)}px, 0px)` }}>
          <rect x={-band / 2} y={frame.top} width={band} height={frame.h} rx="3" fill="var(--fg)" opacity="0.07" />
          <line y1={frame.top} y2={frame.top + frame.h} stroke="var(--fg-2)" strokeOpacity="0.4" />
        </g>
        <rect
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          rx={Math.min(2, rect.width / 4)}
          fill={rect.up ? "var(--profit)" : "var(--loss)"}
        />
      </svg>
      {hover.source === "bars" && (
        <ChartTip
          x={center(i)}
          frame={frame}
          title={titleOf(periods[i], mode)}
          stat={periods[i]}
          periodLabel={PERIOD[mode]}
          hint={HINT[mode]}
          fmt={fmt}
        />
      )}
    </>
  );
}

export function PnlBars({
  periods,
  mode,
  onMode,
  onOpen,
  className,
}: {
  periods: PeriodStat[];
  mode: BarMode;
  onMode: (mode: BarMode) => void;
  onOpen: (period: PeriodStat) => void;
  className?: string;
}) {
  const { fmt } = useView();
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const model = useMemo(() => buildModel(periods, mode, width, height, fmt.axis), [periods, mode, width, height, fmt]);
  return (
    <Panel
      title={TITLE[mode]}
      className={className}
      info={
        <InfoTip label="How this chart is built">
          <p>
            Net P&L added up by the day, week or month each trade closed in. Ranges with more than 180 trading days open
            on weeks, so the bars stay wide enough to read.
          </p>
        </InfoTip>
      }
      actions={
        <div className="no-print">
          <Segmented
            label="Bar size"
            value={mode}
            onChange={onMode}
            options={[
              { value: "day", label: "D", name: "Days" },
              { value: "week", label: "W", name: "Weeks" },
              { value: "month", label: "M", name: "Months" },
            ]}
          />
        </div>
      }
    >
      <div className="flex flex-1 flex-col px-2 pb-2">
        <div ref={ref} className="relative min-h-60 flex-1">
          {model && (
            <ChartSurface
              label={`${TITLE[mode]}, ${periods.length} bars. Use the left and right arrow keys to read each bar and Enter to ${HINT[mode]}.`}
              size={periods.length}
              indexAt={(px) => Math.floor((px - model.frame.left) / model.step)}
              indexOf={(h) => barFor(periods, h)}
              hoverAt={(i) => ({ from: periods[i].from, to: periods[i].to, source: "bars" })}
              onOpen={(i) => onOpen(periods[i])}
              speak={(i) => describe(titleOf(periods[i], mode), periods[i], PERIOD[mode], fmt)}
            >
              <svg viewBox={`0 0 ${model.frame.width} ${model.frame.height}`} className="absolute inset-0 size-full" aria-hidden>
                <Axes
                  frame={model.frame}
                  yTicks={model.yTicks}
                  xTicks={model.xTicks}
                  x={model.center}
                  y={model.y}
                  format={fmt.axis}
                />
                <Dim periods={periods}>
                  <Bars model={model} />
                </Dim>
              </svg>
              <Highlight model={model} periods={periods} mode={mode} />
            </ChartSurface>
          )}
        </div>
      </div>
    </Panel>
  );
}
