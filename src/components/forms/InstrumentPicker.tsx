import { Check, ChevronDown, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, Segmented } from "../ui";
import {
  INSTRUMENTS,
  MAJOR_SYMBOLS,
  OTHER_SYMBOLS,
  asInstrument,
  instrumentFor,
  type Instrument,
} from "../../lib/instruments";
import type { CustomInstrument } from "../../lib/types";
import { cn } from "../../utils/cn";

const UNITS: { value: CustomInstrument["unit"]; label: string }[] = [
  { value: "lots", label: "Lots" },
  { value: "contracts", label: "Contracts" },
  { value: "shares", label: "Shares" },
  { value: "units", label: "Units" },
];

/**
 * Clicking the instrument field opens a list: the majors first, everything else
 * behind "Others", a search box for finding any of them, and a way to add an
 * instrument the journal has never heard of.
 *
 * The list is the only way in — the field is a button, not a text box — so every
 * choice goes through the same place and a typo can never become a silent
 * contract size.
 */
export function InstrumentPicker({
  symbol,
  onSymbol,
  pointValueText,
  onPointValue,
  onLotSize,
  custom,
  onCustom,
  error,
}: {
  symbol: string;
  onSymbol: (value: string) => void;
  pointValueText: string;
  onPointValue: (value: string) => void;
  onLotSize?: (value: string) => void;
  custom: CustomInstrument[];
  onCustom: (list: CustomInstrument[]) => void;
  error?: string;
}) {
  const labelId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [adding, setAdding] = useState(false);
  const [active, setActive] = useState(-1);
  const [draft, setDraft] = useState<CustomInstrument>({ symbol: "", pointValue: 1, unit: "units" });
  const [problem, setProblem] = useState<string | null>(null);
  const [side, setSide] = useState<"bottom" | "top">("bottom");
  const wrap = useRef<HTMLDivElement>(null);
  const searchField = useRef<HTMLInputElement>(null);

  /**
   * The list floats over the form instead of pushing it: opening it must not
   * move the page by a single pixel. If there is not enough room underneath,
   * it opens upwards rather than being cut off by the dialog's scroll area.
   */
  useLayoutEffect(() => {
    if (!open) return;
    const box = wrap.current?.getBoundingClientRect();
    if (!box) return;
    const below = window.innerHeight - box.bottom;
    setSide(below < 320 && box.top > below ? "top" : "bottom");
  }, [open]);

  // Focus the search without the browser scrolling anything to reach it.
  useEffect(() => {
    if (!open || adding) return;
    searchField.current?.focus({ preventScroll: true });
  }, [open, adding]);

  // Clicking anywhere else, or pressing Escape, closes the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const key = symbol.trim().toUpperCase();
  const searching = query.trim().length > 0;
  const q = query.trim().toLowerCase();

  // The list is built from the props, not from a registry filled in elsewhere:
  // the picker has to be correct the instant an instrument is saved.
  const mine = custom.map(asInstrument);
  const saved = new Set(mine.map((c) => c.symbol));
  const everything = [...mine, ...INSTRUMENTS.filter((i) => !saved.has(i.symbol))];
  const lookup = (symbol: string) =>
    mine.find((i) => i.symbol === symbol) ?? INSTRUMENTS.find((i) => i.symbol === symbol);

  const others = OTHER_SYMBOLS.filter((s) => !saved.has(s)).map((s) => instrumentFor(s)!);

  const matches = searching
    ? everything
        .filter((i) => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q))
        // What the trader added themselves answers first.
        .sort((a, b) => Number(saved.has(b.symbol)) - Number(saved.has(a.symbol)))
    : [];

  const sections: { label: string; items: Instrument[] }[] = [];
  if (searching) {
    if (matches.length) sections.push({ label: "Matches", items: matches });
  } else {
    if (mine.length) sections.push({ label: "Your instruments", items: mine });
    sections.push({ label: "Major", items: MAJOR_SYMBOLS.map((s) => lookup(s)!) });
    if (showAll) sections.push({ label: "Others", items: others });
  }
  // Flat order for the keyboard, so the arrows agree with what is on screen.
  const navItems = sections.flatMap((s) => s.items);
  const indexOf = (item: Instrument) => navItems.findIndex((i) => i.symbol === item.symbol);

  function resetPanel() {
    setQuery("");
    setShowAll(false);
    setAdding(false);
    setActive(-1);
    setProblem(null);
  }

  function choose(item: Instrument) {
    onSymbol(item.symbol);
    // A saved instrument's contract size is applied here too, so a fresh save
    // does not depend on anything else having caught up yet.
    if (saved.has(item.symbol)) {
      onPointValue(String(item.pointValue));
      onLotSize?.(String(item.lotSize));
    }
    setOpen(false);
  }

  function openForm(prefill: string) {
    const existing = custom.find((c) => c.symbol === prefill.trim().toUpperCase());
    setDraft(
      existing ?? {
        symbol: prefill.trim().toUpperCase(),
        pointValue: Number(pointValueText) > 0 ? Number(pointValueText) : 1,
        unit: "units",
      },
    );
    setProblem(null);
    setAdding(true);
  }

  function save() {
    const next = draft.symbol.trim().toUpperCase();
    if (!next) {
      setProblem("Give the instrument a symbol, the same one your broker uses.");
      return;
    }
    if (!Number.isFinite(draft.pointValue) || draft.pointValue <= 0) {
      setProblem("Enter how much one unit earns or loses per 1.00 of price movement.");
      return;
    }
    const clean: CustomInstrument = { symbol: next, pointValue: draft.pointValue, unit: draft.unit };
    onCustom([...custom.filter((c) => c.symbol !== next), clean]);
    onSymbol(next);
    onPointValue(String(clean.pointValue));
    onLotSize?.(String(asInstrument(clean).lotSize));
    setOpen(false);
  }

  function remove(target: string) {
    onCustom(custom.filter((c) => c.symbol !== target));
    setActive(-1);
  }

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!navItems.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + navItems.length) % navItems.length);
      return;
    }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const pick = navItems[active] ?? matches[0];
    // Nothing matches: offer to save what was typed as an instrument of its own.
    if (!pick) {
      if (query.trim()) openForm(query);
      return;
    }
    choose(pick);
  }

  return (
    <div>
      <span id={labelId} className="mb-1 block text-[13px] font-medium text-fg-2">
        Instrument
      </span>

      <div ref={wrap} className="relative">
      <button
        type="button"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${labelId}-list`}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) resetPanel();
        }}
        className={cn(
          "field flex items-center justify-between gap-2 text-left transition-colors hover:border-accent active:scale-[0.995]",
          open && "border-accent",
          error && "border-fg-3",
        )}
      >
        <span className={cn("truncate", !key && "text-fg-3")}>{key || "Choose an instrument"}</span>
        <ChevronDown
          size={15}
          className={cn("shrink-0 text-fg-3 transition-transform duration-150", open && "rotate-180")}
          aria-hidden
        />
      </button>

      {open && (
        <div
          id={`${labelId}-list`}
          className={cn(
            // Wider than a narrow column, never wider than the screen, and never
            // a horizontal scrollbar in the dialog behind it.
            "pop absolute z-30 max-h-[min(26rem,calc(100dvh-7rem))] w-[max(100%,17rem)] max-w-[min(22rem,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain p-1.5",
            side === "bottom" ? "top-[calc(100%+6px)]" : "bottom-[calc(100%+6px)]",
          )}
          style={{ animation: "pop-in 140ms var(--ease-out-soft)" }}
        >
        {adding ? (
          <div className="grid gap-2.5 p-1.5">
            <p className="text-[12.5px] font-medium">
              {custom.some((c) => c.symbol === draft.symbol) ? `Edit ${draft.symbol}` : "Your own instrument"}
            </p>
            <label className="grid gap-1">
              <span className="text-[12px] font-medium text-fg-2">Symbol</span>
              <input
                className="field uppercase placeholder:normal-case"
                value={draft.symbol}
                autoComplete="off"
                autoFocus
                placeholder="NAS100"
                onChange={(e) => setDraft((d) => ({ ...d, symbol: e.target.value.toUpperCase() }))}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-[12px] font-medium text-fg-2">Money per 1.00 move</span>
              <input
                className="field"
                inputMode="decimal"
                value={String(draft.pointValue)}
                autoComplete="off"
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setDraft((d) => ({ ...d, pointValue: Number.isFinite(value) ? value : 0 }));
                }}
              />
              <span className="text-[11.5px] leading-relaxed text-fg-3">
                What one unit is worth for each 1.00 of price movement.
              </span>
            </label>
            <div>
              <p className="mb-1 text-[12px] font-medium text-fg-2">Counted in</p>
              <Segmented
                label="Counted in"
                value={draft.unit}
                onChange={(unit) => setDraft((d) => ({ ...d, unit }))}
                options={UNITS}
                stretch
              />
            </div>

            {problem && (
              <p role="alert" className="text-[12px] text-pretty text-fg">
                {problem}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={save}>
                {custom.some((c) => c.symbol === draft.symbol) ? "Save changes" : "Save and use"}
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Back
              </Button>
            </div>
            <p className="text-[11.5px] leading-relaxed text-pretty text-fg-3">
              Saved with your settings, so it is waiting on every device you sign in on.
            </p>
          </div>
        ) : (
          <div className="grid gap-1">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-3"
                aria-hidden
              />
              <input
                ref={searchField}
                className="field h-9 pr-2 pl-8 text-[13.5px]"
                aria-label="Search instruments"
                placeholder="Search, or type a new symbol"
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(-1);
                }}
                onKeyDown={onSearchKey}
              />
            </div>

            <div role="listbox" aria-label="Instruments" className="max-h-[17rem] overflow-y-auto overscroll-contain">
              {sections.map((section) => (
                <div key={section.label}>
                  <p className="px-2 pt-2 pb-1 text-[10.5px] font-semibold tracking-wide text-fg-3 uppercase">
                    {section.label}
                  </p>
                  {section.items.map((item) => {
                    const index = indexOf(item);
                    const selected = item.symbol === key;
                    const edit = custom.some((c) => c.symbol === item.symbol);
                    return (
                      <div key={item.symbol} className="flex items-center">
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onMouseEnter={() => setActive(index)}
                          onClick={() => choose(item)}
                          className={cn(
                            "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left",
                            index === active && "bg-raised",
                          )}
                        >
                          <span className="num shrink-0 text-[13px] font-medium">{item.symbol}</span>
                          <span className="truncate text-[12px] text-fg-3">
                            {edit ? `${item.pointValue} per 1.00` : item.name}
                          </span>
                          {selected && <Check size={13} className="ml-auto shrink-0 text-accent-text" aria-hidden />}
                        </button>
                        {edit && (
                          <button
                            type="button"
                            aria-label={`Remove ${item.symbol}`}
                            title={`Remove ${item.symbol}`}
                            onClick={() => remove(item.symbol)}
                            className="mr-1 grid size-6 shrink-0 place-items-center rounded-md text-fg-3 transition-colors hover:bg-raised hover:text-fg active:scale-90"
                          >
                            <Trash2 size={12} aria-hidden />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {searching && !matches.length && (
                <p className="px-2 py-2 text-[12.5px] leading-relaxed text-pretty text-fg-2">
                  Nothing here matches “{query.trim()}”. Add it below and it is yours from now on.
                </p>
              )}
            </div>

            <div className="mt-0.5 grid gap-0.5 border-t border-line pt-1">
              {!searching && (
                <button
                  type="button"
                  aria-expanded={showAll}
                  onClick={() => {
                    setShowAll((v) => !v);
                    setActive(-1);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[12.5px] text-fg-2 transition-colors hover:bg-raised hover:text-fg active:scale-[0.99]"
                >
                  <span>{showAll ? "Hide others" : "Others"}</span>
                  <span className="num text-[11.5px] text-fg-3">{others.length}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openForm(query)}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[12.5px] font-medium text-accent-text transition-colors hover:bg-raised active:scale-[0.99]"
              >
                <Plus size={13} aria-hidden />
                Add your own instrument
              </button>
            </div>
          </div>
        )}
        </div>
      )}
      </div>

      {error && <p className="mt-1 text-[12px] text-fg">{error}</p>}

      {!error && key && !lookup(key) && (
        <p className="mt-1 text-[11.5px] leading-relaxed text-pretty text-fg-3">
          {key} is not in the list.{" "}
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              resetPanel();
              openForm(key);
            }}
            className="font-medium text-accent-text underline-offset-2 hover:underline"
          >
            Add it as your own
          </button>{" "}
          so its contract size is filled in next time.
        </p>
      )}
    </div>
  );
}
