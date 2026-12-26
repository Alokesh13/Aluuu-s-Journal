import { X } from "lucide-react";
import { isActive } from "../../lib/account";
import { chipsFor, CLEAR_FILTERS } from "../../lib/filters";
import { count } from "../../lib/format";
import type { Currency } from "../../lib/types";
import { useView } from "../../lib/view";

const joined = (list: string[]) =>
  list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;

/** Said once, where the figures change, with a one-tap way out per currency. */
function MixedNotice() {
  const { currencies, workspace, selected, setParams } = useView();
  const only = (c: Currency) =>
    setParams({ account: selected.filter((a) => a.currency === c).map((a) => a.id) });
  const everyActive = workspace.accounts.filter(isActive);
  const everything = selected.length === (everyActive.length || workspace.accounts.length);
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-fg-2">
      <span>
        {everything ? "Your accounts" : "The selected accounts"} use {joined(currencies)}, so results are in R and
        currencies are never added together.
      </span>
      <span className="no-print flex gap-2">
        {currencies.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => only(c)}
            className="font-medium text-accent-text underline decoration-accent/40 underline-offset-3 hover:decoration-accent"
          >
            Show {c} only
          </button>
        ))}
      </span>
    </p>
  );
}

export function FilterChips() {
  const { trades, filters, range, workspace, mixed, setParams } = useView();
  const chips = chipsFor(filters, range, workspace.accounts);
  return (
    <div className="px-4 pt-3 @min-[60rem]/main:px-6">
      <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] @min-[47rem]/main:mx-0 @min-[47rem]/main:flex-wrap @min-[47rem]/main:px-0">
        <p className="mr-1 text-[13px] whitespace-nowrap text-fg-2" aria-live="polite">
          <span className="font-semibold text-fg">{count(trades.length, "trade")}</span> in view
        </p>
        {chips.length === 0 && <p className="text-[13px] whitespace-nowrap text-fg-3">All accounts, all time</p>}
        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setParams(chip.remove)}
            aria-label={`Remove filter ${chip.group}: ${chip.value}`}
            className="group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-line-strong bg-card pr-1.5 pl-2 text-[13px] whitespace-nowrap transition-colors hover:bg-raised pointer-coarse:h-9"
          >
            <span className="text-fg-3">{chip.group}</span>
            <span>{chip.value}</span>
            <X size={13} className="no-print text-fg-3 group-hover:text-fg" aria-hidden />
          </button>
        ))}
        {chips.length > 1 && (
          <button
            type="button"
            onClick={() => setParams(CLEAR_FILTERS)}
            className="no-print h-7 shrink-0 rounded-md px-2 text-[13px] font-medium text-fg-2 hover:text-fg pointer-coarse:h-9"
          >
            Clear all
          </button>
        )}
      </div>
      {mixed && <MixedNotice />}
    </div>
  );
}
