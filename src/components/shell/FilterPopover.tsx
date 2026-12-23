import { SlidersHorizontal } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import type { ClosedTrade } from "../../lib/calc";
import {
  FACET_PARAM,
  facetCount,
  matches,
  OUTCOME_LABEL,
  PLAN_LABEL,
  SIDE_LABEL,
  type Facet,
  type Plan,
} from "../../lib/filters";
import { count } from "../../lib/format";
import type { Outcome, Side } from "../../lib/types";
import { useView } from "../../lib/view";
import { buttonClass, PopoverPanel, SideLabel, TogglePill } from "../ui";

const VALUES: Record<Facet, (t: ClosedTrade) => string[]> = {
  sides: (t) => [t.side],
  results: (t) => [t.outcome],
  setups: (t) => [t.setup],
  symbols: (t) => [t.symbol],
  plan: (t) => [t.followedPlan ? "followed" : "broke"],
  mistakes: (t) => t.mistakes,
};
const FACETS: { id: Facet; title: string; label?: (v: string) => ReactNode; fixed?: string[] }[] = [
  {
    id: "sides",
    title: "Side",
    fixed: Object.keys(SIDE_LABEL),
    label: (v) => <SideLabel side={v as Side} className="text-inherit" />,
  },
  {
    id: "results",
    title: "Result",
    fixed: Object.keys(OUTCOME_LABEL),
    label: (v) => OUTCOME_LABEL[v as Outcome],
  },
  {
    id: "plan",
    title: "Trading plan",
    fixed: Object.keys(PLAN_LABEL),
    label: (v) => PLAN_LABEL[v as Plan],
  },
  { id: "setups", title: "Setup" },
  { id: "symbols", title: "Symbol" },
  { id: "mistakes", title: "Mistake" },
];
const SEARCH_FROM = 15;

function FilterPanel({ onDone }: { onDone: () => void }) {
  const { accountTrades, filters, range, trades, setParams } = useView();
  const [query, setQuery] = useState("");

  // Counts ignore the facet's own selection, so they answer "how many if I add this?"
  const facets = useMemo(
    () =>
      FACETS.map((facet) => {
        const known = new Set<string>(facet.fixed ?? filters[facet.id]);
        if (!facet.fixed) accountTrades.forEach((t) => VALUES[facet.id](t).forEach((v) => known.add(v)));
        const counts = new Map<string, number>();
        for (const t of accountTrades) {
          if (!matches(t, filters, range, facet.id)) continue;
          for (const v of VALUES[facet.id](t)) counts.set(v, (counts.get(v) ?? 0) + 1);
        }
        const options = [...known].map((value) => ({ value, n: counts.get(value) ?? 0 }));
        if (!facet.fixed) options.sort((a, b) => b.n - a.n || a.value.localeCompare(b.value));
        return { ...facet, options };
      }).filter((f) => f.options.length > 0),
    [accountTrades, filters, range],
  );

  const toggle = (facet: Facet, value: string) => {
    const on = filters[facet] as string[];
    setParams({
      [FACET_PARAM[facet]]: on.includes(value) ? on.filter((v) => v !== value) : [...on, value],
    });
  };

  return (
    <>
      <div className="grid gap-4 p-4">
        {facets.map((facet) => {
          const searchable = facet.id === "symbols" && facet.options.length >= SEARCH_FROM;
          const shown = searchable
            ? facet.options.filter((o) => o.value.toLowerCase().includes(query.trim().toLowerCase()))
            : facet.options;
          return (
            <fieldset key={facet.id} className="min-w-0">
              <legend className="mb-1.5 text-[13px] font-medium text-fg-2">{facet.title}</legend>
              {searchable && (
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a symbol"
                  aria-label="Find a symbol"
                  className="field mb-2"
                />
              )}
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                {shown.map((o) => (
                  <TogglePill
                    key={o.value}
                    on={(filters[facet.id] as string[]).includes(o.value)}
                    onClick={() => toggle(facet.id, o.value)}
                  >
                    {facet.label?.(o.value) ?? o.value}
                    <span className="num text-[12px] text-fg-3">{o.n}</span>
                  </TogglePill>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-pop px-4 py-3">
        <p className="text-[13px] text-fg-2" aria-live="polite">
          {count(trades.length, "trade")} in view
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!facetCount(filters)}
            onClick={() =>
              setParams(Object.fromEntries(Object.values(FACET_PARAM).map((param) => [param, null])))
            }
            className={buttonClass("ghost", "h-8")}
          >
            Clear
          </button>
          <button type="button" onClick={onDone} className={buttonClass("outline", "h-8")}>
            Done
          </button>
        </div>
      </div>
    </>
  );
}

export function FilterPopover() {
  const { filters } = useView();
  const [open, setOpen] = useState(false);
  const n = facetCount(filters);
  return (
    <PopoverPanel
      label="Filters"
      open={open}
      onOpenChange={setOpen}
      className="w-96"
      trigger={
        <button type="button" className={buttonClass("outline")}>
          <SlidersHorizontal size={15} className="text-fg-3" aria-hidden />
          Filters
          {n > 0 && (
            <span className="num -mr-0.5 rounded bg-accent-soft px-1.5 text-[12px] text-accent-text">{n}</span>
          )}
        </button>
      }
    >
      <FilterPanel onDone={() => setOpen(false)} />
    </PopoverPanel>
  );
}
