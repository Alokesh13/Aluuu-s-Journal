import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  CalendarDays,
  ChartSpline,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  LayoutDashboard,
  NotebookText,
  Search,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "../utils/cn";

/* -------------------------------------------------------------------------
   Sample data. These are interface previews, not performance claims: every
   figure below is made up to show what the journal looks like when it is full.
   ------------------------------------------------------------------------- */

const EQUITY = [
  0, 420, 1150, 980, 1820, 2460, 2180, 3120, 3890, 3620, 4480, 5240, 4980, 5810, 6620, 6340, 7180,
  7960, 7730, 8520, 9340, 9060, 9880, 10620, 10380, 11120, 11860, 11580, 12080, 12480,
];

const DAILY = [320, -180, 540, 260, -320, 410, 680, -140, 220, 760, -260, 480, 310, -120, 590, -380, 260, 470];

const TRADES = [
  { sym: "NQ", name: "Nasdaq 100", side: "long" as const, setup: "Breakout", r: 2.4, pnl: 520, plan: true },
  { sym: "ES", name: "S&P 500", side: "short" as const, setup: "Reversal", r: -1, pnl: -210, plan: true },
  { sym: "XAUUSD", name: "Gold", side: "long" as const, setup: "Pullback", r: 1.8, pnl: 384, plan: true },
  { sym: "GBPUSD", name: "Sterling", side: "short" as const, setup: "Range", r: 0.6, pnl: 96, plan: false },
  { sym: "BTCUSD", name: "Bitcoin", side: "long" as const, setup: "Momentum", r: -0.4, pnl: -88, plan: false },
  { sym: "CL", name: "Crude oil", side: "short" as const, setup: "Failed break", r: 1.2, pnl: 168, plan: true },
];

const DAY_PNL: Record<number, number> = {
  1: 320,
  2: 180,
  3: -140,
  4: 460,
  7: 250,
  8: -220,
  9: 380,
  10: 640,
  11: -180,
  14: 290,
  15: 520,
  16: -260,
  17: 180,
  18: 410,
  21: -120,
  22: 360,
  23: 240,
  24: 180,
  28: 300,
  29: 260,
  30: 120,
  31: 260,
};

const money = (v: number) =>
  `${v < 0 ? "−" : "+"}$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: v % 1 ? 2 : 0 })}`;
const signedR = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}R`;

/* ------------------------------------------------------------------ pieces */

function PanelBox({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-[10px] border border-lp-line-2 bg-lp-card/70 p-2.5 @min-[34rem]/lpm:p-3",
        className,
      )}
    >
      {children}
    </div>
  );
}

function PanelTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <p className="text-[10.5px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">{children}</p>
      <div className="ml-auto flex items-center gap-1.5">{right}</div>
    </div>
  );
}

function Chip({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-[5px] px-1.5 text-[10px] font-medium whitespace-nowrap",
        active ? "bg-lp-purple/25 text-lp-fg" : "bg-lp-white/5 text-lp-fg-3",
      )}
    >
      {children}
    </span>
  );
}

function Metric({
  label,
  value,
  sub,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "neutral" | "profit" | "loss";
}) {
  return (
    <div className="min-w-0 rounded-[10px] border border-lp-line-2 bg-lp-card/70 px-2.5 py-2">
      <p className="truncate text-[9.5px] font-semibold tracking-[0.09em] text-lp-fg-3 uppercase">{label}</p>
      <p
        data-figure
        className={cn(
          "num mt-1 truncate text-[15px] leading-none font-semibold tracking-[-0.01em] @min-[30rem]/lpm:text-[17px]",
          tone === "profit" && "text-lp-profit",
          tone === "loss" && "text-lp-loss",
          tone === "neutral" && "text-lp-fg",
        )}
      >
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-[10px] text-lp-fg-3">{sub}</p>}
    </div>
  );
}

function SideTag({ side }: { side: "long" | "short" }) {
  const Icon = side === "long" ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-0.5 text-[10.5px] text-lp-fg-2">
      <Icon size={11} strokeWidth={2.2} aria-hidden />
      {side === "long" ? "Long" : "Short"}
    </span>
  );
}

/* ------------------------------------------------------------------ charts */

function smooth(points: [number, number][]) {
  if (points.length < 2) return "";
  let d = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

export function EquityCurve({
  values = EQUITY,
  height = 168,
  showEnd = true,
  className,
}: {
  values?: number[];
  height?: number;
  showEnd?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const w = 620;
  const h = height;
  const pad = { t: 12, r: 16, b: 20, l: 44 };
  const max = Math.max(...values);
  const min = Math.min(...values, 0);
  const x = (i: number) => pad.l + (i / (values.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (h - pad.t - pad.b);
  const pts = values.map((v, i) => [x(i), y(v)] as [number, number]);
  const line = smooth(pts);
  const base = h - pad.b;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round((max - (max - min) * t) / 100) * 100);
  const end = pts[pts.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("h-auto w-full overflow-visible", className)}
      role="img"
      aria-label="Cumulative profit and loss curve"
    >
      <defs>
        <linearGradient id={`fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9149c6" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#9149c6" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#9149c6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`line-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c39ae6" />
          <stop offset="60%" stopColor="#a461d3" />
          <stop offset="100%" stopColor="#9149c6" />
        </linearGradient>
      </defs>

      {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
        const gy = pad.t + (h - pad.t - pad.b) * t;
        return (
          <g key={i}>
            <line x1={pad.l} x2={w - pad.r} y1={gy} y2={gy} stroke="#29252f" strokeWidth="1" />
            <text x={pad.l - 8} y={gy + 3.5} textAnchor="end" fill="#7a7484" fontSize="9.5" fontStretch="90%">
              {`$${ticks[i].toLocaleString("en-US")}`}
            </text>
          </g>
        );
      })}

      <path d={`${line} L ${x(values.length - 1)} ${base} L ${pad.l} ${base} Z`} fill={`url(#fill-${uid})`} />
      <path
        d={line}
        fill="none"
        stroke={`url(#line-${uid})`}
        strokeWidth="2.1"
        strokeLinecap="round"
        className="lp-draw"
      />

      {showEnd && (
        <>
          <line x1={end[0]} x2={end[0]} y1={pad.t} y2={base} stroke="#9149c6" strokeOpacity="0.3" strokeDasharray="3 3" />
          <circle cx={end[0]} cy={end[1]} r="7" fill="#9149c6" fillOpacity="0.18" />
          <circle cx={end[0]} cy={end[1]} r="3.2" fill="#c39ae6" stroke="#09090b" strokeWidth="1.2" />
          <g transform={`translate(${Math.min(end[0] - 46, w - 116)}, ${Math.max(end[1] - 34, 2)})`}>
            <rect width="104" height="26" rx="6" fill="#17171d" stroke="#29252f" />
            <text x="9" y="10.5" fill="#7a7484" fontSize="7.5" letterSpacing="0.6">
              NET P&amp;L
            </text>
            <text x="9" y="21" fill="#f5f3f7" fontSize="10.5" fontWeight="600" fontStretch="92%">
              +$12,480.50
            </text>
          </g>
        </>
      )}

      {["Sep", "Oct", "Nov", "Dec"].map((label, i) => (
        <text
          key={label}
          x={pad.l + ((w - pad.l - pad.r) / 3) * i}
          y={h - 5}
          fill="#7a7484"
          fontSize="9.5"
          textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}
        >
          {label}
        </text>
      ))}
    </svg>
  );
}

function DailyBars({ values = DAILY }: { values?: number[] }) {
  const max = Math.max(...values.map(Math.abs));
  return (
    <div className="flex h-[118px] items-end gap-[3px] @min-[34rem]/lpm:gap-1.5" aria-hidden>
      {values.map((v, i) => {
        const height = Math.max(6, (Math.abs(v) / max) * 48);
        return (
          <div key={i} className="flex h-full flex-1 flex-col justify-center">
            <div className="flex h-1/2 items-end">
              {v > 0 && (
                <div
                  className="w-full rounded-[2px] bg-lp-profit/80"
                  style={{ height: `${(height / 48) * 100}%` }}
                />
              )}
            </div>
            <div className="h-px w-full bg-lp-line" />
            <div className="flex h-1/2 items-start">
              {v < 0 && (
                <div
                  className="w-full rounded-[2px] bg-lp-loss/80"
                  style={{ height: `${(height / 48) * 100}%` }}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Spark({ values, tone = "neutral" }: { values: number[]; tone?: "neutral" | "profit" | "loss" }) {
  const w = 84;
  const h = 26;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const d = smooth(
    values.map((v, i) => [
      (i / (values.length - 1)) * w,
      h - 2 - ((v - min) / (max - min || 1)) * (h - 4),
    ] as [number, number]),
  );
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-6 w-20" aria-hidden>
      <path
        d={d}
        fill="none"
        strokeWidth="1.6"
        strokeLinecap="round"
        className={cn(
          tone === "profit" && "stroke-lp-profit",
          tone === "loss" && "stroke-lp-loss",
          tone === "neutral" && "stroke-lp-purple",
        )}
      />
    </svg>
  );
}

/* ---------------------------------------------------------------- calendar */

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function CalendarPanel({ compact = false }: { compact?: boolean }) {
  // December 2026 starts on a Tuesday, so the Monday-first grid opens with one gap.
  const cells: (number | null)[] = [null, ...Array.from({ length: 31 }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const total = Object.values(DAY_PNL).reduce((a, b) => a + b, 0);
  const greens = Object.values(DAY_PNL).filter((v) => v > 0).length;
  const reds = Object.values(DAY_PNL).filter((v) => v < 0).length;

  return (
    <div className="@container/lpm min-w-0">
      <div className="mb-2 flex items-center gap-2">
        <p data-figure className="text-[11.5px] font-semibold text-lp-fg">
          December 2026
        </p>
        <span className="ml-auto inline-flex items-center gap-0.5 text-lp-fg-3">
          <ChevronLeft size={11} aria-hidden />
          <ChevronRight size={11} aria-hidden />
        </span>
      </div>

      <div className="grid grid-cols-7 gap-[3px]">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="pb-0.5 text-center text-[8.5px] font-semibold tracking-wide text-lp-fg-3">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-[3px]">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const pnl = DAY_PNL[day];
          const weekend = i % 7 >= 5;
          return (
            <div
              key={i}
              className={cn(
                "flex flex-col justify-between rounded-[4px] border px-1 py-0.5",
                compact ? "h-7" : "h-8 @min-[22rem]/lpm:h-9",
                pnl === undefined
                  ? "border-lp-line-2 bg-lp-white/[0.015]"
                  : pnl > 0
                    ? "border-lp-profit/25 bg-lp-profit/12"
                    : "border-lp-loss/25 bg-lp-loss/12",
                weekend && "opacity-45",
              )}
            >
              <span
                data-figure
                className={cn(
                  "text-[8px] leading-none",
                  pnl === undefined ? "text-lp-fg-3" : pnl > 0 ? "text-lp-profit" : "text-lp-loss",
                )}
              >
                {day}
              </span>
              {pnl !== undefined && !compact && (
                <span
                  data-figure
                  className={cn(
                    "hidden text-[8px] leading-none font-medium @min-[19rem]/lpm:block",
                    pnl > 0 ? "text-lp-profit" : "text-lp-loss",
                  )}
                >
                  {pnl > 0 ? "+" : "−"}
                  {Math.abs(pnl)}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center gap-2 text-[9.5px] text-lp-fg-3">
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-lp-profit" /> {greens} green
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-lp-loss" /> {reds} red
        </span>
        <span data-figure className="ml-auto font-medium text-lp-fg">
          {money(total)}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ tables */

function TradesTable({ rows = TRADES, dense = false }: { rows?: typeof TRADES; dense?: boolean }) {
  return (
    <div className="min-w-0 overflow-hidden">
      <div className="grid grid-cols-[minmax(0,1.35fr)_52px_64px] items-center gap-2 border-b border-lp-line-2 pb-1.5 @min-[24rem]/lpm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_52px_64px] text-[8.5px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">
        <span>Instrument</span>
        <span className="hidden @min-[24rem]/lpm:block">Setup</span>
        <span className="text-right">R</span>
        <span className="text-right">P&amp;L</span>
      </div>
      {rows.slice(0, dense ? 4 : 6).map((t) => (
        <div
          key={t.sym + t.setup}
          className="grid grid-cols-[minmax(0,1.35fr)_52px_64px] items-center gap-2 border-b border-lp-line-2 py-1.5 @min-[24rem]/lpm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_52px_64px] last:border-b-0"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="grid size-5 shrink-0 place-items-center rounded-[4px] bg-lp-white/6 text-[8px] font-semibold text-lp-fg-2">
              {t.sym.slice(0, 2)}
            </span>
            <span className="min-w-0">
              <span data-figure className="block truncate text-[10.5px] font-medium text-lp-fg">
                {t.sym}
              </span>
              <span className="block">
                <SideTag side={t.side} />
              </span>
            </span>
          </div>
          <div className="hidden min-w-0 @min-[24rem]/lpm:block">
            <span className="block truncate text-[10px] text-lp-fg-2">{t.setup}</span>
            <span className="block truncate text-[8.5px] text-lp-fg-3">{t.name}</span>
          </div>
          <span
            data-figure
            className={cn(
              "text-right text-[10px] font-medium",
              t.r > 0 ? "text-lp-profit" : "text-lp-loss",
            )}
          >
            {signedR(t.r)}
          </span>
          <span
            data-figure
            className={cn(
              "text-right text-[10.5px] font-semibold",
              t.pnl > 0 ? "text-lp-profit" : "text-lp-loss",
            )}
          >
            {money(t.pnl)}
          </span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------- panels */

export function DashboardPanel() {
  return (
    <div className="@container/lpm grid gap-2 @min-[34rem]/lpm:gap-2.5">
      <div className="grid grid-cols-2 gap-2 @min-[34rem]/lpm:grid-cols-3 @min-[56rem]/lpm:grid-cols-5">
        <Metric label="Net P&L" value="+$12,480.50" tone="profit" sub="+12.4% on start" />
        <Metric label="Win rate" value="62.4%" sub="38 W · 23 L" />
        <Metric label="Profit factor" value="2.18" sub="Gross win ÷ loss" />
        <Metric label="Avg win / loss" value="$412 / $189" sub="2.18× ratio" />
        <Metric label="Expectancy" value="+0.74R" tone="profit" sub="Per closed trade" />
      </div>

      <div className="grid gap-2 @min-[48rem]/lpm:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)] @min-[48rem]/lpm:gap-2.5">
        <PanelBox>
          <PanelTitle
            right={
              <>
                <Chip>1M</Chip>
                <Chip>3M</Chip>
                <Chip active>All</Chip>
              </>
            }
          >
            Cumulative P&amp;L
          </PanelTitle>
          <div className="flex items-end gap-2">
            <p data-figure className="text-[17px] leading-none font-semibold text-lp-fg">
              $12,480.50
            </p>
            <p data-figure className="pb-0.5 text-[10px] font-medium text-lp-profit">
              +14.2%
            </p>
          </div>
          <EquityCurve className="mt-1" />
        </PanelBox>

        <PanelBox>
          <PanelTitle right={<Chip active>Daily</Chip>}>Daily P&amp;L</PanelTitle>
          <div className="flex items-end justify-between">
            <div>
              <p data-figure className="text-[15px] leading-none font-semibold text-lp-profit">
                +$4,080
              </p>
              <p className="mt-1 text-[9.5px] text-lp-fg-3">December</p>
            </div>
            <Spark values={DAILY} tone="profit" />
          </div>
          <div className="mt-2">
            <DailyBars />
          </div>
          <div className="mt-1.5 flex justify-between text-[8.5px] text-lp-fg-3">
            <span>1 Dec</span>
            <span>16 Dec</span>
            <span>31 Dec</span>
          </div>
        </PanelBox>
      </div>

      <div className="grid gap-2 @min-[48rem]/lpm:grid-cols-[minmax(0,1fr)_minmax(0,1.85fr)] @min-[48rem]/lpm:gap-2.5">
        <PanelBox>
          <PanelTitle>Calendar</PanelTitle>
          <CalendarPanel compact />
        </PanelBox>
        <PanelBox>
          <PanelTitle
            right={
              <>
                <span className="hidden items-center gap-1 text-[9px] text-lp-fg-3 @min-[30rem]/lpm:inline-flex">
                  <Check size={10} className="text-lp-purple-light" aria-hidden /> plan followed
                </span>
                <Chip>Recent</Chip>
              </>
            }
          >
            Recent trades
          </PanelTitle>
          <TradesTable />
        </PanelBox>
      </div>
    </div>
  );
}

export function AnalyticsPanel() {
  return (
    <div className="@container/lpm grid gap-2 @min-[34rem]/lpm:gap-2.5">
      <div className="grid grid-cols-2 gap-2 @min-[34rem]/lpm:grid-cols-3 @min-[52rem]/lpm:grid-cols-6">
        <Metric label="Profit factor" value="2.18" sub="Target 1.5+" />
        <Metric label="Expectancy" value="+0.74R" tone="profit" sub="Per trade" />
        <Metric label="Win rate" value="62.4%" sub="38 W · 23 L" />
        <Metric label="Max drawdown" value="−6.2%" tone="loss" sub="−$6,180" />
        <Metric label="Recovery" value="3.4" sub="Win ÷ drawdown" />
        <Metric label="Avg R" value="0.51" sub="All trades" />
      </div>

      <div className="grid gap-2 @min-[44rem]/lpm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] @min-[44rem]/lpm:gap-2.5">
        <PanelBox>
          <PanelTitle right={<Chip active>Equity</Chip>}>Performance curve</PanelTitle>
          <EquityCurve height={172} />
        </PanelBox>
        <PanelBox>
          <PanelTitle>By setup</PanelTitle>
          <div className="grid gap-2">
            {[
              { name: "Breakout", r: 2.1, w: 82 },
              { name: "Pullback", r: 1.4, w: 56 },
              { name: "Reversal", r: 0.6, w: 26 },
              { name: "Momentum", r: -0.4, w: 14 },
            ].map((row) => (
              <div key={row.name}>
                <div className="mb-1 flex items-center justify-between text-[10px]">
                  <span className="text-lp-fg-2">{row.name}</span>
                  <span data-figure className={row.r > 0 ? "text-lp-profit" : "text-lp-loss"}>
                    {signedR(row.r)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-lp-white/5">
                  <div
                    className={cn("h-full rounded-full", row.r > 0 ? "bg-lp-profit/70" : "bg-lp-loss/70")}
                    style={{ width: `${row.w}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-lp-line-2 pt-2 text-[9.5px] text-lp-fg-3">
            <span>Best setup</span>
            <span className="font-medium text-lp-fg">Breakout · 2.1R</span>
          </div>
        </PanelBox>
      </div>
    </div>
  );
}

export function JournalPanel() {
  return (
    <div className="@container/lpm grid gap-2 @min-[36rem]/lpm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @min-[36rem]/lpm:gap-2.5">
      <PanelBox>
        <div className="mb-2 flex items-center gap-2">
          <div className="grid size-7 place-items-center rounded-[6px] border border-lp-line bg-lp-surface text-[9px] font-semibold text-lp-fg-2">
            24
          </div>
          <div>
            <p className="text-[11px] font-semibold text-lp-fg">Thursday, 24 December</p>
            <p className="text-[9px] text-lp-fg-3">NQ · 2 trades · closed</p>
          </div>
          <Chip active>Bullish</Chip>
        </div>

        <p className="mb-1 text-[9px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">Mood</p>
        <div className="mb-3 flex flex-wrap gap-1">
          {["Calm", "Focused", "Confident", "Anxious"].map((m, i) => (
            <span
              key={m}
              className={cn(
                "inline-flex h-5 items-center rounded-[5px] border px-1.5 text-[9.5px]",
                i < 2
                  ? "border-lp-purple/50 bg-lp-purple/20 text-lp-fg"
                  : "border-lp-line-2 text-lp-fg-3",
              )}
            >
              {i < 2 && <Check size={8} className="mr-0.5" aria-hidden />}
              {m}
            </span>
          ))}
        </div>

        <div className="mb-1 flex items-center justify-between">
          <p className="text-[9px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">Discipline</p>
          <p data-figure className="text-[10px] font-semibold text-lp-fg">
            7<span className="text-lp-fg-3">/10</span>
          </p>
        </div>
        <div className="flex gap-[3px]">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                i < 7 ? "bg-lp-purple" : "bg-lp-white/8",
              )}
            />
          ))}
        </div>
      </PanelBox>

      <PanelBox className="flex flex-col">
        <PanelTitle right={<Chip>Saved</Chip>}>Notes</PanelTitle>
        <p className="text-[10px] leading-relaxed text-lp-fg-2">
          Liquidity swept above the Asia high into the London open. I waited for the reclaim instead of
          chasing the first push — the entry came to me.
        </p>
        <div className="mt-2 rounded-[6px] border border-lp-line-2 bg-lp-surface/60 p-2">
          <p className="text-[9px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">Lesson</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-lp-fg">
            The best trades feel boring. Patience is the edge, not the setup.
          </p>
        </div>
        <div className="mt-auto flex flex-wrap gap-1 pt-2">
          <span className="inline-flex h-5 items-center rounded-[5px] border border-lp-line px-1.5 text-[9px] text-lp-fg-2">
            Entered early
          </span>
          <span className="inline-flex h-5 items-center rounded-[5px] border border-lp-line px-1.5 text-[9px] text-lp-fg-2">
            Plan followed
          </span>
        </div>
      </PanelBox>
    </div>
  );
}

export function TradeLogPanel() {
  return (
    <div className="@container/lpm min-w-0">
      <PanelBox>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-5 items-center gap-1 rounded-[5px] border border-lp-line-2 px-1.5 text-[9.5px] text-lp-fg-3">
            <Search size={9} aria-hidden /> Search
          </span>
          <Chip active>Dec 2026</Chip>
          <Chip>All setups</Chip>
          <Chip>Plan followed</Chip>
          <span className="ml-auto text-[9px] text-lp-fg-3">6 of 38</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1.2fr)_58px_64px] items-center gap-2 border-b border-lp-line-2 pb-1.5 @min-[22rem]/lpm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_58px_64px] text-[8.5px] font-semibold tracking-[0.08em] text-lp-fg-3 uppercase">
          <span>Instrument</span>
          <span className="hidden @min-[22rem]/lpm:block">Entry → Exit</span>
          <span className="text-right">R</span>
          <span className="text-right">Net</span>
        </div>
        {TRADES.map((t) => (
          <div
            key={t.sym + t.setup}
            className="grid grid-cols-[minmax(0,1.2fr)_58px_64px] items-center gap-2 border-b border-lp-line-2 py-1.5 @min-[22rem]/lpm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_58px_64px] last:border-b-0"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="grid size-5 shrink-0 place-items-center rounded-[4px] bg-lp-white/6 text-[8px] font-semibold text-lp-fg-2">
                {t.sym.slice(0, 2)}
              </span>
              <span className="min-w-0">
                <span data-figure className="block truncate text-[10.5px] font-medium text-lp-fg">
                  {t.sym}
                </span>
                <SideTag side={t.side} />
              </span>
            </div>
            <span data-figure className="hidden truncate text-[9.5px] text-lp-fg-2 @min-[22rem]/lpm:block">
              20,140 → 20,210
            </span>
            <span
              data-figure
              className={cn("text-right text-[10px] font-medium", t.r > 0 ? "text-lp-profit" : "text-lp-loss")}
            >
              {signedR(t.r)}
            </span>
            <span
              data-figure
              className={cn("text-right text-[10.5px] font-semibold", t.pnl > 0 ? "text-lp-profit" : "text-lp-loss")}
            >
              {money(t.pnl)}
            </span>
          </div>
        ))}
      </PanelBox>
    </div>
  );
}

export function CalendarPanelCard() {
  return (
    <div className="@container/lpm min-w-0">
      <PanelBox>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Chip active>Month</Chip>
          <Chip>Week</Chip>
          <Chip>Day</Chip>
          <span data-figure className="ml-auto text-[10px] font-semibold text-lp-profit">
            +$4,080
          </span>
        </div>
        <CalendarPanel />
        <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-lp-line-2 pt-2">
          <div>
            <p className="text-[8.5px] tracking-[0.08em] text-lp-fg-3 uppercase">Best day</p>
            <p data-figure className="text-[10.5px] font-medium text-lp-profit">
              +$640 <span className="text-lp-fg-3">Thu 10</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[8.5px] tracking-[0.08em] text-lp-fg-3 uppercase">Worst day</p>
            <p data-figure className="text-[10.5px] font-medium text-lp-loss">
              −$260 <span className="text-lp-fg-3">Wed 16</span>
            </p>
          </div>
        </div>
      </PanelBox>
    </div>
  );
}

export function RiskPanel() {
  return (
    <div className="@container/lpm min-w-0">
      <PanelBox>
        <PanelTitle right={<Chip active>NQ</Chip>}>Position size</PanelTitle>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { label: "Account", value: "100,000" },
            { label: "Risk %", value: "0.75" },
            { label: "Entry", value: "20,140" },
            { label: "Stop", value: "19,980" },
          ].map((f) => (
            <div key={f.label} className="rounded-[6px] border border-lp-line-2 bg-lp-surface/70 px-2 py-1.5">
              <p className="text-[8.5px] tracking-[0.06em] text-lp-fg-3 uppercase">{f.label}</p>
              <p data-figure className="text-[11px] font-medium text-lp-fg">
                {f.value}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-2 rounded-[8px] border border-lp-purple/35 bg-lp-purple/10 p-2">
          <p className="text-[8.5px] tracking-[0.08em] text-lp-purple-light uppercase">Size</p>
          <div className="flex items-end justify-between">
            <p data-figure className="text-[19px] leading-none font-semibold text-lp-fg">
              4.68
            </p>
            <p data-figure className="text-[10px] text-lp-fg-2">
              risk $750
            </p>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 border-t border-lp-purple/20 pt-2 text-center">
            {[
              ["Points", "160"],
              ["Reward", "1 : 1.25"],
              ["At target", "+$937"],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="text-[8px] tracking-[0.06em] text-lp-fg-3 uppercase">{k}</p>
                <p data-figure className="text-[10px] font-medium text-lp-fg">
                  {v}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5">
          <span className="w-10 shrink-0 text-[8.5px] text-lp-fg-3">Stop</span>
          <div className="relative h-1.5 flex-1 rounded-full bg-lp-loss/25">
            <div className="absolute inset-y-0 left-0 w-[45%] rounded-full bg-lp-loss/70" />
          </div>
          <span data-figure className="w-12 text-right text-[8.5px] text-lp-loss">
            −$750
          </span>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="w-10 shrink-0 text-[8.5px] text-lp-fg-3">Target</span>
          <div className="relative h-1.5 flex-1 rounded-full bg-lp-profit/25">
            <div className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-lp-profit/70" />
          </div>
          <span data-figure className="w-12 text-right text-[8.5px] text-lp-profit">
            +$937
          </span>
        </div>
      </PanelBox>
    </div>
  );
}

function EdgeGauge({ score }: { score: number }) {
  const r = 34;
  const c = Math.PI * r;
  return (
    <div className="relative grid place-items-center">
      <svg viewBox="0 0 90 52" className="w-[104px]" aria-hidden>
        <path
          d={`M ${45 - r} 46 A ${r} ${r} 0 0 1 ${45 + r} 46`}
          fill="none"
          stroke="#29252f"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d={`M ${45 - r} 46 A ${r} ${r} 0 0 1 ${45 + r} 46`}
          fill="none"
          stroke="#9149c6"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute bottom-0 text-center">
        <p data-figure className="text-[20px] leading-none font-semibold text-lp-fg">
          {score}
        </p>
        <p className="text-[8px] tracking-[0.1em] text-lp-fg-3 uppercase">Edge score</p>
      </div>
    </div>
  );
}

export function ProgressPanel() {
  const months = [
    { m: "Sep", v: 1240, bar: 30 },
    { m: "Oct", v: 2180, bar: 53 },
    { m: "Nov", v: 3420, bar: 84 },
    { m: "Dec", v: 4080, bar: 100 },
  ];
  return (
    <div className="@container/lpm min-w-0">
      <div className="grid gap-2 @min-[30rem]/lpm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <PanelBox>
        <PanelTitle>Monthly net</PanelTitle>
        <div className="flex h-[92px] items-end gap-2">
          {months.map((m) => (
            <div key={m.m} className="flex h-full flex-1 flex-col justify-end gap-1">
              <p data-figure className="text-center text-[8.5px] font-medium text-lp-fg-2">
                {money(m.v)}
              </p>
              <div className="rounded-t-[3px] bg-lp-profit/70" style={{ height: `${m.bar}%` }} />
              <p className="text-center text-[8px] text-lp-fg-3">{m.m}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-lp-line-2 pt-2">
          <span className="text-[9px] text-lp-fg-3">4 month trend</span>
          <span data-figure className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-lp-profit">
            <ArrowUpRight size={10} aria-hidden /> +$11,920
          </span>
        </div>
      </PanelBox>

      <div className="grid gap-2">
        <PanelBox className="flex items-center gap-3">
          <EdgeGauge score={78} />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-lp-fg">Execution improving</p>
            <p className="text-[9px] text-lp-fg-3">Last 30 days</p>
            <div className="mt-1.5 grid gap-1">
              {[
                ["Discipline", "7.4/10"],
                ["Plan followed", "81%"],
                ["Avg R", "+0.51"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2 text-[9px]">
                  <span className="text-lp-fg-3">{k}</span>
                  <span data-figure className="font-medium text-lp-fg">
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </PanelBox>
        <PanelBox>
          <PanelTitle>Discipline trend</PanelTitle>
          <div className="flex h-10 items-end gap-1">
            {[44, 52, 48, 61, 66, 63, 72, 78].map((v, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-[2px] bg-lp-purple/60"
                style={{ height: `${v}%`, opacity: 0.45 + (i / 8) * 0.55 }}
              />
            ))}
          </div>
        </PanelBox>
      </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- workspace */

export type WorkspacePanel = "dashboard" | "journal" | "analytics" | "trades" | "calendar" | "risk";

const PANEL_TITLES: Record<WorkspacePanel, string> = {
  dashboard: "Dashboard",
  journal: "Daily journal",
  analytics: "Analytics",
  trades: "Trade log",
  calendar: "Calendar",
  risk: "Risk tools",
};

const RAIL = [
  { icon: LayoutDashboard, panel: "dashboard" },
  { icon: NotebookText, panel: "journal" },
  { icon: ChartSpline, panel: "analytics" },
  { icon: CalendarDays, panel: "calendar" },
  { icon: Calculator, panel: "risk" },
  { icon: Gauge, panel: "trades" },
];

function PanelBody({ panel }: { panel: WorkspacePanel }) {
  switch (panel) {
    case "journal":
      return <JournalPanel />;
    case "analytics":
      return <AnalyticsPanel />;
    case "trades":
      return <TradeLogPanel />;
    case "calendar":
      return <CalendarPanelCard />;
    case "risk":
      return <RiskPanel />;
    default:
      return <DashboardPanel />;
  }
}

export function WorkspaceMock({
  panel = "dashboard",
  className,
}: {
  panel?: WorkspacePanel;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={`Interface preview of ${PANEL_TITLES[panel].toLowerCase()} in Aluuu's Journal`}
      className={cn(
        "@container/lpm overflow-hidden rounded-[13px] border border-lp-line bg-lp-bg shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]",
        className,
      )}
    >
      <div className="flex items-stretch">
        <aside className="hidden w-11 shrink-0 flex-col items-center gap-1 border-r border-lp-line-2 bg-lp-surface/70 py-2.5 @min-[44rem]/lpm:flex">
          <span className="mb-1.5 grid size-6 place-items-center rounded-[6px] bg-lp-purple text-[10px] font-bold text-lp-white">
            A
          </span>
          {RAIL.map(({ icon: Icon, panel: p }) => (
            <span
              key={p}
              className={cn(
                "grid size-7 place-items-center rounded-[6px]",
                p === panel ? "bg-lp-purple/22 text-lp-purple-light" : "text-lp-fg-3",
              )}
            >
              <Icon size={13} aria-hidden />
            </span>
          ))}
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 border-b border-lp-line-2 bg-lp-surface/50 px-2.5 py-2">
            <p className="text-[11px] font-semibold whitespace-nowrap text-lp-fg">{PANEL_TITLES[panel]}</p>
            <div className="ml-auto flex min-w-0 items-center gap-1.5">
              <span className="hidden h-5 min-w-0 items-center gap-1.5 rounded-[5px] border border-lp-line-2 bg-lp-card px-1.5 text-[9.5px] whitespace-nowrap text-lp-fg-2 @min-[32rem]/lpm:inline-flex">
                <span className="size-1.5 rounded-full bg-lp-purple" />
                FTMO 100K
                <span className="text-lp-fg-3">Prop · Phase 2</span>
              </span>
              <span className="hidden h-5 items-center rounded-[5px] border border-lp-line-2 bg-lp-card px-1.5 text-[9.5px] whitespace-nowrap text-lp-fg-3 @min-[26rem]/lpm:inline-flex">
                Dec 2026
              </span>
              <span className="inline-flex h-5 items-center gap-0.5 rounded-[5px] border border-lp-line-2 bg-lp-card p-0.5">
                <span className="grid h-4 place-items-center rounded-[3px] bg-lp-purple/25 px-1 text-[9px] font-medium text-lp-fg">
                  $
                </span>
                <span className="grid h-4 place-items-center px-1 text-[9px] text-lp-fg-3">R</span>
              </span>
            </div>
          </div>

          <div className="min-h-[22rem] bg-lp-bg p-2 @min-[34rem]/lpm:p-2.5">
            <PanelBody panel={panel} />
          </div>
        </div>
      </div>
    </div>
  );
}
