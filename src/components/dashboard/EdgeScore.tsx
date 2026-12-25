import { TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { useSize } from "../../hooks";
import { EDGE_MARKS, EDGE_MIN_TRADES, edgeScore, type EdgeAxis, type Metrics } from "../../lib/calc";
import { count } from "../../lib/format";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { InfoTip, Panel } from "../ui";
import { CountTo } from "./gauges";

const RINGS = [25, 50, 75, 100];

function Radar({ axes, className }: { axes: EdgeAxis[]; className?: string }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const cx = width / 2;
  const cy = height / 2;
  // The widest corner label is about 58px and starts at the corner itself.
  const radius = Math.max(30, Math.min((width / 2 - 57) / 0.866, (height - 72) / 2, 140));
  const at = (i: number, share: number): [number, number] => {
    const angle = ((-90 + i * 60) * Math.PI) / 180;
    return [cx + Math.cos(angle) * radius * share, cy + Math.sin(angle) * radius * share];
  };
  const shape = (share: (i: number) => number) =>
    `M${axes.map((_, i) => at(i, share(i)).map((v) => v.toFixed(1)).join(",")).join("L")}Z`;
  const summary = axes.map((a) => `${a.label} ${a.value}`).join(", ");

  return (
    <div ref={ref} className={cn("relative", className)}>
      {width > 0 && (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="absolute inset-0 size-full"
          role="img"
          aria-label={summary}
        >
          {RINGS.map((r) => (
            <path key={r} d={shape(() => r / 100)} fill="none" stroke="var(--line)" />
          ))}
          {axes.map((a, i) => {
            const [x, y] = at(i, 1);
            return <line key={a.id} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" />;
          })}
          <path
            d={shape((i) => axes[i].score / 100)}
            fill="var(--accent)"
            fillOpacity="0.2"
            stroke="var(--accent)"
            strokeWidth="1.75"
            strokeLinejoin="round"
            className="morph"
          />
          {axes.map((a, i) => {
            const [x, y] = at(i, a.score / 100);
            return <circle key={a.id} cx={x} cy={y} r="2.6" fill="var(--accent)" className="morph" />;
          })}
          {axes.map((a, i) => {
            const [x, y] = at(i, 1);
            const side = i === 0 || i === 3 ? 0 : i < 3 ? 1 : -1;
            // Side labels start at their corner but never run past the panel edge.
            const room = a.label.length * 4.75 + 2;
            const tx = side > 0 ? Math.min(x - 2, width - room) : side < 0 ? Math.max(x + 2, room) : x;
            const ty = i === 0 ? y - 25 : i === 1 || i === 5 ? y - 22 : i === 3 ? y + 17 : y + 19;
            return (
              <g key={a.id} textAnchor={side === 0 ? "middle" : side > 0 ? "start" : "end"}>
                <text x={tx} y={ty} className="tick">
                  {a.label}
                </text>
                <text x={tx} y={ty + 15} className="num" fontSize="13" fontWeight="600" fill="var(--fg)">
                  {a.value}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

const BANDS = [0, ...EDGE_MARKS].map((from, i) => ({ from, to: EDGE_MARKS[i] ?? 100 }));

function ScoreBar({ score }: { score: number }) {
  return (
    <div aria-hidden>
      <div className="flex gap-[3px]">
        {BANDS.map(({ from, to }) => (
          <span
            key={from}
            className="h-2 overflow-hidden rounded-[3px] bg-track"
            style={{ flex: `${to - from} 0 0` }}
          >
            <span
              className="morph block h-full bg-accent"
              style={{ width: `${Math.min(1, Math.max(0, (score - from) / (to - from))) * 100}%` }}
            />
          </span>
        ))}
      </div>
      <div className="num-tight relative mt-1 h-4 text-[11px] text-fg-3">
        {EDGE_MARKS.map((m) => (
          <span key={m} className="absolute -translate-x-1/2" style={{ left: `${m}%` }}>
            {m}
          </span>
        ))}
      </div>
    </div>
  );
}

function AxisTable({ axes, score }: { axes: EdgeAxis[]; score: number }) {
  return (
    <table className="num w-full text-[12px]">
      <thead className="text-left text-fg-3">
        <tr>
          <th className="pb-1 font-medium">Axis</th>
          <th className="pb-1 pl-3 font-medium">Scale</th>
          <th className="pb-1 pl-3 text-right font-medium">Score</th>
          <th className="pb-1 pl-3 text-right font-medium">Weight</th>
        </tr>
      </thead>
      <tbody>
        {axes.map((a) => (
          <tr key={a.id} className="border-t border-line text-fg-2">
            <td className="py-1.5 whitespace-normal">
              <span className="font-medium text-fg">{a.label}</span>
              <span className="block text-fg-3">{a.meaning}</span>
            </td>
            <td className="py-1.5 pl-3">{a.scale}</td>
            <td className="py-1.5 pl-3 text-right text-fg">{Math.round(a.score)}</td>
            <td className="py-1.5 pl-3 text-right">{a.weight}</td>
          </tr>
        ))}
        <tr className="border-t border-line-strong font-medium text-fg">
          <td className="pt-1.5" colSpan={2}>
            Weighted total
          </td>
          <td className="pt-1.5 pl-3 text-right">{score}</td>
          <td className="pt-1.5 pl-3 text-right">100</td>
        </tr>
      </tbody>
    </table>
  );
}

export function EdgeScore({ metrics, className }: { metrics: Metrics; className?: string }) {
  const { mixed } = useView();
  const edge = useMemo(() => edgeScore(metrics), [metrics]);
  return (
    <Panel
      title="Edge score"
      className={cn("@container/edge flex", className)}
      actions={
        <p className="truncate pr-1 text-[13px] font-medium text-balance">{edge.verdict === "No clear edge yet" ? edge.verdict : `${edge.verdict} edge`}</p>
      }
      info={
        <InfoTip label="How Edge score is calculated" className="w-[27rem]">
          <p className="mb-2.5">
            Six measures, each scored 0 to 100 in a straight line between two stated points, then weighted. 80 and up is
            strong, 60 solid, 40 developing.
          </p>
          <AxisTable axes={edge.axes} score={edge.score} />
          <p className="mt-2.5">
            Drawdown is measured trade by trade against starting balances plus everything closed before this range.
            {mixed && " Balances are converted to R using each account's average risk, so currencies are never added."}
          </p>
        </InfoTip>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
        <Radar axes={edge.axes} className="min-h-[13.5rem] flex-1" />
        <div className="grid gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="whitespace-nowrap">
              <span className="num-hero text-[1.75rem]">
                <CountTo value={edge.score} format={(v) => String(Math.round(v))} />
              </span>{" "}
              <span className="text-[13px] text-fg-3">out of 100</span>
            </p>
            {metrics.count < EDGE_MIN_TRADES && (
              <p className="flex items-start justify-end gap-1.5 text-right text-[12px] text-fg-2">
                <TriangleAlert size={13} className="mt-[2px] shrink-0 text-accent-text" aria-hidden />
                <span>
                  Only {count(metrics.count, "trade")} in view. Below {EDGE_MIN_TRADES}, treat this as a rough read.
                </span>
              </p>
            )}
          </div>
          <ScoreBar score={edge.score} />
        </div>
      </div>
    </Panel>
  );
}
