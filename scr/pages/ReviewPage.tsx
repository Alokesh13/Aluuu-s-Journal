import { useMemo } from "react";
import { GradeBadge, InfoTip, Link, Panel, toneOf } from "../components/ui";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { groupDays, type DayStat } from "../lib/calc";
import { fmtWeekdayDay } from "../lib/dates";
import { count } from "../lib/format";
import type { Outcome } from "../lib/types";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";
import { TradeTable } from "./LogPage";

type Kind = "winning-trades" | "losing-trades" | "winning-entries" | "losing-entries";

const TITLES: Record<Kind, string> = {
  "winning-trades": "Winning trades",
  "losing-trades": "Losing trades",
  "winning-entries": "Winning entries",
  "losing-entries": "Losing entries",
};

const outcomeOf = (kind: Kind): Outcome =>
  kind.startsWith("winning") ? "win" : "loss";

function EntryCard({ day }: { day: DayStat }) {
  const { href, fmt, workspace, prefs } = useView();
  const entry = workspace.journal[day.key];
  if (!entry) return null;
  return (
    <li className="border-t border-line px-4 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="flex items-center gap-2">
          <Link to={href("/journal", { day: day.key })} className="font-medium hover:underline">
            {fmtWeekdayDay(day.key)}
          </Link>
          <GradeBadge letter={day.grade.letter} />
          <span className={cn("num text-[13px] font-semibold", toneOf(day.value))}>{fmt.full(day.value)}</span>
        </p>
        <p className="num text-[13px] text-fg-3">
          {count(day.trades.length, "trade")}, {day.grade.score} / 100
        </p>
      </div>
      <dl className="mt-1.5 flex flex-wrap gap-x-4 text-[13px] text-fg-2">
        {[
          ["Bias", entry.bias],
          ["Emotion", entry.emotion],
          ["Discipline", `${entry.discipline} / 10`],
          ["Week starts", prefs.weekStart === 1 ? "Monday" : prefs.weekStart === 0 ? "Sunday" : "Saturday"],
        ].map(([label, value]) => (
          <div key={label} className="flex gap-1.5">
            <dt className="text-fg-3">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {entry.analysis && <p className="mt-2 max-w-prose text-pretty">{entry.analysis}</p>}
      {entry.lessons && (
        <p className="mt-1.5 max-w-prose text-pretty text-fg-2">
          <span className="text-fg-3">Lesson: </span>
          {entry.lessons}
        </p>
      )}
    </li>
  );
}

export function ReviewPage({ kind }: { kind: Kind }) {
  const { trades, basis, workspace } = useView();
  const empty = useEmptyState();
  const ready = workspace.accounts.length > 0;
  const want = outcomeOf(kind);
  const isTrades = kind.endsWith("trades");

  const list = useMemo(
    () => (isTrades ? trades.filter((t) => t.outcome === want) : []),
    [trades, isTrades, want],
  );
  const days = useMemo(() => groupDays(trades, basis), [trades, basis]);
  const entries = useMemo(
    () => (isTrades ? [] : days.filter((d) => d.outcome === want && workspace.journal[d.key])),
    [days, isTrades, want, workspace.journal],
  );

  const body =
    empty ??
    (isTrades ? (
      <div className="grid gap-3">
        <p className="text-fg-2" aria-live="polite">
          {count(list.length, "trade")} in view,{" "}
          {count(days.filter((d) => d.outcome === want).length, "day", "days")} {want === "win" ? "up" : "down"}.
        </p>
        <TradeTable trades={list} />
      </div>
    ) : (
      <Panel
        title={TITLES[kind]}
        info={
          <InfoTip label={`What counts as ${want === "win" ? "a winning" : "a losing"} day`}>
            <p>
              The day&rsquo;s net P&amp;L decides it, after the same breakeven band used everywhere else. Entries show
              the journal written on those days: bias, emotion, discipline, analysis and the lesson.
            </p>
          </InfoTip>
        }
      >
        {entries.length ? (
          <ul>
            {entries.map((d) => (
              <EntryCard key={d.key} day={d} />
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-fg-2">
            No {want === "win" ? "winning" : "losing"} days with a journal entry in view.
          </p>
        )}
      </Panel>
    ));

  return (
    <>
      <HeaderBar title={TITLES[kind]} controls={ready} />
      {ready && trades.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">{body}</div>
    </>
  );
}
