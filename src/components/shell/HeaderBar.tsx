import type { ReactNode } from "react";
import { money, rMultiple } from "../../lib/format";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Segmented } from "../ui";
import { AccountPicker } from "./AccountPicker";
import { FilterPopover } from "./FilterPopover";
import { RangePopover } from "./RangePopover";

function UnitToggle() {
  const { unit, mixed, currency, currencies, setParams } = useView();
  // The symbol alone, taken from the formatter so it always matches the figures.
  const symbol = money(0, currency, { decimals: 0 }).replace("0", "").trim();
  return (
    <Segmented
      label="Show results in"
      value={unit}
      onChange={(next) => setParams({ unit: next === "r" ? "r" : null })}
      options={[
        {
          value: "money",
          label: mixed ? "$" : symbol,
          name: mixed ? `Money is off while ${currencies.join(" and ")} accounts are both selected` : "Money",
          disabled: mixed,
        },
        { value: "r", label: rMultiple(0, { decimals: 0 }).slice(-1), name: "R-multiples" },
      ]}
    />
  );
}

export function HeaderBar({
  title,
  controls,
  actions,
}: {
  title: string;
  /** Filters, period, accounts and unit. Off on pages they do not affect. */
  controls?: boolean;
  actions?: ReactNode;
}) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b border-line bg-bg print:static",
        // Two rows on a phone: the title scrolls away and the controls stay.
        controls && "-top-[2.875rem] pointer-coarse:-top-[3.25rem] @min-[47rem]/main:top-0!",
      )}
    >
      <div className="flex min-h-14 flex-wrap items-center gap-2 px-4 py-2.5 @min-[60rem]/main:px-6">
        <div className="mr-auto flex min-w-0 items-center gap-2.5">
          <h1 className="truncate text-[18px] font-semibold tracking-[-0.01em]">{title}</h1>
        </div>
        {actions}
        {controls && (
          <>
            <div className="no-print">
              <UnitToggle />
            </div>
            <div className="no-print flex w-full min-w-0 gap-2 @min-[47rem]/main:w-auto">
              <FilterPopover />
              <RangePopover />
              <AccountPicker />
            </div>
          </>
        )}
      </div>
    </header>
  );
}
