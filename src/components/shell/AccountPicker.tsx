import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { count, money } from "../../lib/format";
import { useView } from "../../lib/view";
import { useDialogs } from "../forms/dialogs";
import { buttonClass, PopoverPanel } from "../ui";

export function AccountPicker() {
  const { workspace, selected, mixed, currency, balances, closed, setParams } = useView();
  const { openAccount } = useDialogs();
  const [open, setOpen] = useState(false);
  const { accounts } = workspace;
  const all = selected.length === accounts.length;
  const trades = useMemo(() => {
    const n = new Map<string, number>();
    for (const t of closed) n.set(t.accountId, (n.get(t.accountId) ?? 0) + 1);
    return n;
  }, [closed]);

  const choose = (ids: string[]) =>
    setParams({ account: ids.length === accounts.length ? null : ids });
  const toggle = (id: string) => {
    const ids = selected.map((a) => a.id);
    if (!ids.includes(id)) choose(accounts.map((a) => a.id).filter((x) => ids.includes(x) || x === id));
    else if (ids.length > 1) choose(ids.filter((x) => x !== id));
  };

  const name = selected.length === 1 ? selected[0].name : all ? "All accounts" : `${selected.length} accounts`;
  const total = selected.reduce((acc, a) => acc + (balances.get(a.id) ?? 0), 0);
  if (!accounts.length) return null;

  return (
    <PopoverPanel
      label="Accounts"
      open={open}
      onOpenChange={setOpen}
      className="w-[21rem] p-1.5"
      trigger={
        <button type="button" className={buttonClass("outline", "min-w-0 flex-1 shrink @min-[47rem]/main:flex-none")}>
          <span className="truncate">{name}</span>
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
              onChange={() => choose(accounts.map((a) => a.id))}
              className="size-4 accent-(--accent)"
            />
            <span className="text-[13px] font-medium">All accounts</span>
          </label>
          <div className="mx-2.5 my-1 border-t border-line" />
        </>
      )}
      <ul>
        {accounts.map((a) => (
          <li key={a.id} className="group flex items-center rounded-lg hover:bg-raised">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-2.5">
              <input
                type="checkbox"
                checked={selected.includes(a)}
                onChange={() => toggle(a.id)}
                className="size-4 shrink-0 accent-(--accent)"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{a.name}</span>
                <span className="block text-[12px] text-fg-3">
                  {a.currency}, {count(trades.get(a.id) ?? 0, "trade")}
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
        ))}
      </ul>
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
    </PopoverPanel>
  );
}
