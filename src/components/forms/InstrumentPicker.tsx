import { Plus, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Button, Field, Segmented } from "../ui";
import { QUICK_SYMBOLS, allInstruments, instrumentFor } from "../../lib/instruments";
import type { CustomInstrument } from "../../lib/types";
import { cn } from "../../utils/cn";

const UNITS: { value: CustomInstrument["unit"]; label: string }[] = [
  { value: "lots", label: "Lots" },
  { value: "contracts", label: "Contracts" },
  { value: "shares", label: "Shares" },
  { value: "units", label: "Units" },
];

/**
 * Five instruments one tap away, everything else a keystroke away, and a place
 * to define your own.
 *
 * The field stays a plain input on purpose — a broker's symbol list is longer
 * than any dropdown worth scrolling — and the chips are accelerators for it.
 * "Other" opens a small form for the instruments this journal has never heard
 * of, which is then remembered for every trade after it.
 */
export function InstrumentPicker({
  symbol,
  onSymbol,
  pointValueText,
  onPointValue,
  custom,
  onCustom,
  error,
}: {
  symbol: string;
  onSymbol: (value: string) => void;
  pointValueText: string;
  onPointValue: (value: string) => void;
  custom: CustomInstrument[];
  onCustom: (list: CustomInstrument[]) => void;
  error?: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CustomInstrument>({ symbol: "", pointValue: 1, unit: "units" });
  const [problem, setProblem] = useState<string | null>(null);

  const key = symbol.trim().toUpperCase();
  const saved = custom.find((c) => c.symbol === key);
  const known = instrumentFor(key);
  const customNames = custom.map((c) => c.symbol).filter((s) => !QUICK_SYMBOLS.includes(s));
  const chips = [...QUICK_SYMBOLS, ...customNames];

  function openPanel() {
    setDraft(saved ?? { symbol: key, pointValue: Number(pointValueText) > 0 ? Number(pointValueText) : 1, unit: "units" });
    setProblem(null);
    setOpen(true);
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
    // Set the contract value straight away rather than waiting for the registry
    // to catch up with the saved list.
    onPointValue(String(clean.pointValue));
    setOpen(false);
  }

  function remove(target: string) {
    onCustom(custom.filter((c) => c.symbol !== target));
    setOpen(false);
  }

  return (
    <div>
      <Field label="Instrument" error={error}>
        {(p) => (
          <div className="relative">
            <input
              {...p}
              className={cn("field uppercase placeholder:normal-case")}
              inputMode="text"
              value={symbol}
              autoComplete="off"
              list={listId}
              placeholder="XAUUSD"
              onChange={(e) => onSymbol(e.target.value.toUpperCase())}
            />
          </div>
        )}
      </Field>
      <datalist id={listId}>
        {allInstruments().map((i) => (
          <option key={i.symbol} value={i.symbol}>
            {i.name}
          </option>
        ))}
      </datalist>

      <div role="group" aria-label="Common instruments" className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => {
          const active = chip === key;
          const mine = custom.some((c) => c.symbol === chip);
          return (
            <button
              key={chip}
              type="button"
              aria-pressed={active}
              title={mine ? `${chip} — your own instrument` : instrumentFor(chip)?.name}
              onClick={() => onSymbol(chip)}
              className={cn(
                "h-7 rounded-full border px-2.5 text-[12px] font-medium transition-[color,background-color,border-color,scale] duration-150 active:scale-95",
                active
                  ? "border-accent bg-accent-soft text-fg"
                  : "border-line-strong bg-card text-fg-2 hover:text-fg",
                mine && !active && "border-dashed",
              )}
            >
              {chip}
            </button>
          );
        })}
        <button
          type="button"
          onClick={openPanel}
          aria-expanded={open}
          className={cn(
            "inline-flex h-7 items-center gap-1 rounded-full border border-dashed px-2.5 text-[12px] font-medium transition-[color,border-color,scale] duration-150 active:scale-95",
            open ? "border-accent text-fg" : "border-line-strong text-fg-2 hover:text-fg",
          )}
        >
          <Plus size={12} aria-hidden />
          Other
        </button>
      </div>

      {!known && key.length > 0 && !open && (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-pretty text-fg-3">
          {key} is not one this journal knows.{" "}
          <button
            type="button"
            onClick={openPanel}
            className="font-medium text-accent-text underline-offset-2 hover:underline"
          >
            Save it as your own
          </button>{" "}
          so its contract size is filled in next time — or just type the value below.
        </p>
      )}

      {open && (
        <div className="@container/inst mt-2 grid gap-2.5 rounded-lg border border-line-strong bg-sunken p-3">
          <p className="text-[12.5px] font-medium">
            {saved ? `Edit ${saved.symbol}` : "Your own instrument"}
          </p>
          <div className="grid gap-2.5 @min-[19rem]/inst:grid-cols-2">
            <Field label="Symbol">
              {(p) => (
                <input
                  {...p}
                  className="field uppercase placeholder:normal-case"
                  value={draft.symbol}
                  autoComplete="off"
                  autoFocus
                  placeholder="NAS100"
                  onChange={(e) => setDraft((d) => ({ ...d, symbol: e.target.value.toUpperCase() }))}
                />
              )}
            </Field>
            <Field
              label="Money per 1.00 move"
              hint="What one unit is worth for each 1.00 of price movement."
            >
              {(p) => (
                <input
                  {...p}
                  className="field"
                  inputMode="decimal"
                  value={String(draft.pointValue)}
                  autoComplete="off"
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    setDraft((d) => ({ ...d, pointValue: Number.isFinite(value) ? value : 0 }));
                  }}
                />
              )}
            </Field>
          </div>
          <div>
            <p className="mb-1 text-[13px] font-medium text-fg-2">Counted in</p>
            <Segmented
              label="Counted in"
              value={draft.unit}
              onChange={(unit) => setDraft((d) => ({ ...d, unit }))}
              options={UNITS}
            />
          </div>

          {problem && (
            <p role="alert" className="text-[12px] text-pretty text-fg">
              {problem}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={save}>
              {saved ? "Save changes" : "Save and use"}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            {saved && (
              <Button
                variant="ghost"
                onClick={() => remove(saved.symbol)}
                className="ml-auto gap-1.5 text-fg-2"
                aria-label={`Remove ${saved.symbol} from your instruments`}
              >
                <Trash2 size={13} aria-hidden />
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11.5px] leading-relaxed text-pretty text-fg-3">
            Saved with the rest of your settings, so it is waiting on every device you sign in on.
          </p>
        </div>
      )}
    </div>
  );
}
