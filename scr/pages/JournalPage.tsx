import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Button, ConfirmButton, Field, IconButton, Link, Panel, Segmented, toneOf } from "../components/ui";
import { tally } from "../lib/calc";
import { addDays, fmtFull, fmtWeekdayDay, isDayKey } from "../lib/dates";
import { count } from "../lib/format";
import { actions } from "../lib/store";
import { BIASES, EMOTIONS, type Bias, type DayKey, type Emotion, type JournalEntry } from "../lib/types";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

const LISTED = 40;

type Draft = Omit<JournalEntry, "day">;
const BLANK: Draft = { bias: "Neutral", emotion: "Calm", discipline: 7, analysis: "", lessons: "" };
const FIELDS = Object.keys(BLANK) as (keyof Draft)[];

/** Saves a moment after the last change, and at once when leaving the day or the page. */
function Editor({ day, saved }: { day: DayKey; saved: JournalEntry | undefined }) {
  const [draft, setDraft] = useState<Draft>(saved ?? BLANK);
  const stored: Draft = saved ?? BLANK;
  const dirty = FIELDS.some((f) => draft[f] !== stored[f]);
  const pending = useRef<Draft | null>(null);
  pending.current = dirty ? draft : null;
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => actions.saveEntry({ ...draft, day }), 500);
    return () => window.clearTimeout(timer);
  }, [day, draft, dirty]);
  useEffect(() => {
    const flush = () => {
      if (pending.current) actions.saveEntry({ ...pending.current, day });
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [day]);

  return (
    <div className="grid gap-4 px-4 pb-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <p className="mb-1 text-[13px] font-medium text-fg-2">Bias</p>
          <Segmented
            label="Bias"
            value={draft.bias}
            onChange={(bias: Bias) => set({ bias })}
            options={BIASES.map((b) => ({ value: b, label: b }))}
          />
        </div>
        <Field label="Emotion" className="w-36">
          {(p) => (
            <select
              {...p}
              className="field"
              value={draft.emotion}
              onChange={(e) => set({ emotion: e.target.value as Emotion })}
            >
              {EMOTIONS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={`Discipline, ${draft.discipline} / 10`} className="min-w-44 flex-1">
          {(p) => (
            <input
              {...p}
              type="range"
              min={1}
              max={10}
              value={draft.discipline}
              onChange={(e) => set({ discipline: Number(e.target.value) })}
              className="h-9 w-full accent-(--accent)"
            />
          )}
        </Field>
      </div>
      <Field label="Analysis">
        {(p) => (
          <textarea
            {...p}
            className="field min-h-36"
            value={draft.analysis}
            onChange={(e) => set({ analysis: e.target.value })}
            placeholder="What did you expect, and what happened?"
          />
        )}
      </Field>
      <Field label="Lessons">
        {(p) => (
          <textarea
            {...p}
            className="field"
            value={draft.lessons}
            onChange={(e) => set({ lessons: e.target.value })}
            placeholder="What will you do differently, or the same?"
          />
        )}
      </Field>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <p className="text-[13px] text-fg-3" aria-live="polite">
          {dirty ? "Saving…" : saved ? "Saved" : "Saves as you type"}
        </p>
        {saved && (
          <ConfirmButton
            label="Delete entry"
            sure="Delete for good"
            variant="ghost"
            onConfirm={() => {
              actions.deleteEntry(day);
              setDraft(BLANK);
            }}
          />
        )}
      </div>
    </div>
  );
}

export function JournalPage() {
  const { workspace, params, today, closed, accountTrades, basis, fmt, href, setParams } = useView();
  const entries = useMemo(
    () => Object.values(workspace.journal).sort((a, b) => (a.day < b.day ? 1 : -1)),
    [workspace.journal],
  );
  const asked = params.get("day");
  const day = isDayKey(asked) ? asked : (entries[0]?.day ?? today);
  const trades = useMemo(() => accountTrades.filter((t) => t.day === day), [accountTrades, day]);
  const stat = tally(trades, basis);
  const [shown, setShown] = useState(LISTED);
  const go = (d: DayKey) => setParams({ day: d }, { replace: true });

  return (
    <>
      <HeaderBar title="Daily journal" />
      <div className="grid items-start gap-3 px-4 pt-3 pb-6 @min-[52rem]/main:grid-cols-[minmax(0,1fr)_20rem] @min-[60rem]/main:px-6">
        <Panel
          title={fmtFull(day)}
          actions={
            <div className="flex items-center gap-1">
              <input
                type="date"
                aria-label="Go to date"
                className="field hidden w-36 @min-[32rem]/main:block"
                value={day}
                max={today}
                onChange={(e) => isDayKey(e.target.value) && go(e.target.value)}
              />
              <IconButton label="Previous day" onClick={() => go(addDays(day, -1))}>
                <ChevronLeft size={17} aria-hidden />
              </IconButton>
              <IconButton label="Next day" disabled={day >= today} onClick={() => go(addDays(day, 1))}>
                <ChevronRight size={17} aria-hidden />
              </IconButton>
            </div>
          }
        >
          {closed.length > 0 && (
            <p className="num px-4 pb-4 text-[13px] text-fg-2">
              {trades.length ? (
                <>
                  <span className={cn("font-semibold", toneOf(stat.value))}>{fmt.full(stat.value)}</span> from{" "}
                  {count(trades.length, "trade")}.{" "}
                  <Link to={href("/dashboard", { day })} className="font-medium text-accent-text hover:underline">
                    Open day
                  </Link>
                </>
              ) : (
                "No trades closed this day."
              )}
            </p>
          )}
          <Editor key={day} day={day} saved={workspace.journal[day]} />
        </Panel>
        <Panel title={entries.length ? count(entries.length, "entry", "entries") : "No entries yet"}>
          <ul className="px-2 pb-2">
            {entries.slice(0, shown).map((e) => (
              <li key={e.day}>
                <button
                  type="button"
                  aria-current={e.day === day ? "true" : undefined}
                  onClick={() => go(e.day)}
                  className={cn("w-full rounded-lg px-2 py-2 text-left hover:bg-raised", e.day === day && "bg-raised")}
                >
                  <span className="flex justify-between gap-3 text-[13px]">
                    <span className="font-medium">{fmtWeekdayDay(e.day)}</span>
                    <span className="num text-fg-3">
                      {e.emotion}, {e.discipline} / 10
                    </span>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[13px] text-fg-2">{e.analysis || e.lessons}</span>
                </button>
              </li>
            ))}
          </ul>
          {shown < entries.length && (
            <div className="px-4 pb-4">
              <Button onClick={() => setShown(shown + LISTED)}>Show more</Button>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
