import { ChevronDown, Plus, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { fullTypeLabel, isActive, isFinished, statusLabel, statusTone } from "../../lib/account";
import { count, money } from "../../lib/format";
import type { Account } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { useDialogs } from "../forms/dialogs";
import { buttonClass, Link, PopoverPanel, Tag } from "../ui";

export function AccountPicker() {
  const { workspace, selected, mixed, currency, balances, closed, setParams } = useView();
  const { openAccount } = useDialogs();
  const [open, setOpen] = useState(false);
  const { accounts } = workspace;

  const active = accounts.filter(isActive);
  const finished = accounts.filter(isFinished);
  // With nothing left active the journal falls back to every account, so the
  // "all" box has to match that case too.
  const baseIds = (active.length ? active : accounts).map((a) => a.id);
  const all = selected.length === baseIds.length && baseIds.every((id) => selected.some((a) => a.id === id));

  const trades = useMemo(() => {
    const n = new Map<string, number>();
    for (const t of closed) n.set(t.accountId, (n.get(t.accountId) ?? 0) + 1);
    return n;
  }, [closed]);

  /**
   * The default view is the active accounts, so picking exactly those leaves the
   * address clean. Anything else is written down as an explicit choice.
   */
  const choose = (ids: string[]) => {
    const activeIds = active.map((a) => a.id);
    const onlyActive = activeIds.length > 0 && ids.length === activeIds.length && ids.every((id) => activeIds.includes(id));
    setParams({ account: onlyActive ? null : ids });
  };
  const toggle = (id: string) => {
    const ids = selected.map((a) => a.id);
    if (!ids.includes(id)) choose(accounts.map((a) => a.id).filter((x) => ids.includes(x) || x === id));
    else if (ids.length > 1) choose(ids.filter((x) => x !== id));
  };

  const only = selected.length === 1 ? selected[0] : null;
  const name = only ? only.name : all ? "All accounts" : `${selected.length} accounts`;
  const total = selected.reduce((acc, a) => acc + (balances.get(a.id) ?? 0), 0);
  if (!accounts.length) return null;

  const row = (a: Account) => (
    <li key={a.id} className="group flex items-center rounded-lg hover:bg-raised">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-2.5">
        <input
          type="checkbox"
          checked={selected.includes(a)}
          onChange={() => toggle(a.id)}
          className="size-4 shrink-0 accent-(--accent)"
        />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className={cn("truncate text-[13px] font-medium", !isActive(a) && "text-fg-2")}>{a.name}</span>
            {!isActive(a) && <Tag tone={statusTone(a)}>{statusLabel(a)}</Tag>}
          </span>
          <span className="block truncate text-[12px] text-fg-3">
            {fullTypeLabel(a)} · {a.currency}, {count(trades.get(a.id) ?? 0, "trade")}
          </span>
        </span>
        <span className="num text-[13px]">{money(balances.get(a.id) ?? 0, a.currency)}</span>
      </label>
      {accounts.length > 1 ? (
        <button
          type="button"
          onClick={() => choose([a.id])}
          aria-label={`Show only ${a.name}`}
          className="mx-1.5 rounded-md px-1.5 py-1 text-[12px] font-medium text-fg-3 hover:text-accent-text"
        >
          Only
        </button>
      ) : (
        <span className="w-2.5" />
      )}
    </li>
  );

  return (
    <PopoverPanel
      label="Accounts"
      open={open}
      onOpenChange={setOpen}
      className="w-[23rem] p-1.5"
      trigger={
        <button type="button" className={buttonClass("outline", "min-w-0 flex-1 shrink @min-[47rem]/main:flex-none")}>
          <span className="truncate">{name}</span>
          {only && !isActive(only) && <Tag tone={statusTone(only)}>{statusLabel(only)}</Tag>}
          {!mixed && (
            <span className="num hidden text-fg-2 @min-[26rem]/main:inline">
              {money(total, currency, { decimals: 0 })}
            </span>
          )}
          <ChevronDown size={14} className="shrink-0 text-fg-3" aria-hidden />
        </button>
      }
    >
      {accounts.length > 1 && (
        <>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 hover:bg-raised">
            <input
              type="checkbox"
              checked={all}
              ref={(el) => {
                if (el) el.indeterminate = !all;
              }}
              onChange={() => choose(baseIds)}
              className="size-4 accent-(--accent)"
            />
            <span className="min-w-0 flex-1 text-[13px] font-medium">
              {active.length ? "All active accounts" : "All accounts"}
            </span>
            {finished.length > 0 && active.length > 0 && (
              <span className="text-[12px] text-fg-3">{finished.length} finished</span>
            )}
          </label>
          <div className="mx-2.5 my-1 border-t border-line" />
        </>
      )}
      <ul>{active.map(row)}</ul>
      {finished.length > 0 && (
        <>
          {active.length > 0 && (
            <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-[0.06em] text-fg-3 uppercase">
              Finished
            </p>
          )}
          <ul>{finished.map(row)}</ul>
          <p className="px-2.5 pt-1 pb-1.5 text-[12px] text-pretty text-fg-3">
            Kept for the record. Their trades are left out of the totals until one is ticked.
          </p>
        </>
      )}
      <div className="mx-2.5 my-1 border-t border-line" />
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          openAccount();
        }}
        className={buttonClass("ghost", "w-full justify-start px-2.5")}
      >
        <Plus size={15} aria-hidden />
        Add account
      </button>
      <Link
        to="/settings"
        onClick={() => setOpen(false)}
        className={buttonClass("ghost", "w-full justify-start px-2.5")}
      >
        <SlidersHorizontal size={15} aria-hidden />
        Manage accounts
      </Link>
    </PopoverPanel>
  );
}
