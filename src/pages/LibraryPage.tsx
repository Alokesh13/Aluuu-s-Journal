import { BookOpen, Check, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useEmptyState } from "../components/dashboard/EmptyStates";
import { FilterChips } from "../components/shell/FilterChips";
import { HeaderBar } from "../components/shell/HeaderBar";
import { Button, Field, Panel, Segmented, toneOf } from "../components/ui";
import { fmtDay, fmtWeekdayDay } from "../lib/dates";
import { count } from "../lib/format";
import { actions } from "../lib/store";
import { useView } from "../lib/view";
import { cn } from "../utils/cn";

type Kind = "notebook" | "reading-list";

/* ------------------------------------------------------------------ notebook */

type Source = "journal" | "trades";
interface Note {
  id: string;
  day: string;
  source: Source;
  title: string;
  body: string;
  value: number;
}

function useNotes(): Note[] {
  const { workspace, closed, unit } = useView();
  return useMemo(() => {
    const out: Note[] = [];
    for (const entry of Object.values(workspace.journal)) {
      if (entry.analysis)
        out.push({
          id: `j:${entry.day}`,
          day: entry.day,
          source: "journal",
          title: fmtWeekdayDay(entry.day),
          body: entry.analysis,
          value: 0,
        });
      if (entry.lessons)
        out.push({
          id: `l:${entry.day}`,
          day: entry.day,
          source: "journal",
          title: `${fmtWeekdayDay(entry.day)} · lesson`,
          body: entry.lessons,
          value: 0,
        });
    }
    for (const t of closed) {
      if (!t.note) continue;
      const same = closed.filter((o) => o.symbol === t.symbol && o.setup === t.setup);
      const s = same.reduce((acc, o) => acc + (unit === "r" ? o.r : o.net), 0);
      out.push({
        id: `t:${t.id}`,
        day: t.day,
        source: "trades",
        title: `${t.symbol} · ${t.setup}`,
        body: t.note,
        value: s,
      });
    }
    return out.sort((a, b) => (a.day < b.day ? 1 : -1));
  }, [workspace.journal, closed, unit]);
}

function Notebook() {
  const { trades, unit } = useView();
  const notes = useNotes();
  const [filter, setFilter] = useState<"all" | Source>("all");
  const empty = useEmptyState();
  const shown = notes.filter((n) => filter === "all" || n.source === filter);
  return (
    <>
      <HeaderBar title="Notebook" />
      {trades.length > 0 && <FilterChips />}
      <div className="grid gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        {empty ?? (
          <Panel
            title={count(shown.length, "note", "notes")}
            actions={
              <div className="no-print">
                <Segmented
                  label="Which notes"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "all", label: "All" },
                    { value: "journal", label: "Journal" },
                    { value: "trades", label: "Trades" },
                  ]}
                />
              </div>
            }
          >
            {shown.length ? (
              <ul>
                {shown.map((n) => (
                  <li key={n.id} className="border-t border-line px-4 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-medium">{n.title}</p>
                      <span className="text-[12px] text-fg-3">{fmtDay(n.day)}</span>
                    </div>
                    <p className="mt-1 max-w-prose text-pretty text-fg-2">{n.body}</p>
                    {n.source === "trades" && n.value !== 0 && (
                      <p className={cn("num mt-1 text-[13px] font-medium", toneOf(n.value))}>
                        {unit === "r" ? `${n.value > 0 ? "+" : ""}${n.value.toFixed(2)}R` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-fg-2">
                Nothing here yet. Write a note after a trade, or in the daily journal.
              </p>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------- reading list */

function ReadingList() {
  const { workspace } = useView();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const add = () => {
    if (!title.trim()) return;
    actions.addReading(title.trim(), note.trim() || undefined);
    setTitle("");
    setNote("");
  };
  const open = workspace.readingList.filter((r) => !r.done);
  const done = workspace.readingList.filter((r) => r.done);

  return (
    <>
      <HeaderBar title="Reading list" />
      <div className="grid max-w-3xl gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <Panel title="Add something to read">
          <form
            className="grid gap-3 px-4 pb-4 @min-[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <Field label="Title">
              {(p) => (
                <input
                  {...p}
                  className="field"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Trading in the Zone"
                  autoComplete="off"
                />
              )}
            </Field>
            <Field label="Note">
              {(p) => (
                <input
                  {...p}
                  className="field"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Why it is on the list"
                  autoComplete="off"
                />
              )}
            </Field>
            <div className="flex items-end">
              <Button type="submit" variant="primary" disabled={!title.trim()}>
                <Plus size={15} aria-hidden />
                Add
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title={count(workspace.readingList.length, "book", "books")}>
          {workspace.readingList.length ? (
            <ul>
              {[...open, ...done].map((item) => (
                <li key={item.id} className="flex items-start gap-3 border-t border-line px-4 py-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    aria-label={`Mark ${item.title} as ${item.done ? "unread" : "read"}`}
                    onClick={() => actions.toggleReading(item.id)}
                    className={cn(
                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded border transition-colors",
                      item.done ? "border-accent bg-accent text-on-accent" : "border-line-strong text-transparent",
                    )}
                  >
                    <Check size={13} strokeWidth={3} aria-hidden />
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block font-medium", item.done && "text-fg-3 line-through")}>
                      {item.title}
                    </span>
                    {item.note && <span className="block text-[13px] text-fg-2">{item.note}</span>}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => actions.removeReading(item.id)}
                    className="grid size-7 place-items-center rounded-md text-fg-3 hover:bg-raised hover:text-fg"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-2 px-4 py-6 text-fg-2">
              <BookOpen size={16} className="text-fg-3" aria-hidden />
              Nothing on the list yet. Add the books and articles you want to work through.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}

export function LibraryPage({ kind }: { kind: Kind }) {
  return kind === "notebook" ? <Notebook /> : <ReadingList />;
}
