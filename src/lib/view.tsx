import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useToday } from "../hooks";
import { isActive } from "./account";
import { accountBalances, closeTrades, type ClosedTrade } from "./calc";
import { carry, matches, parseFilters, resolveRange, type Filters, type Range } from "./filters";
import { makeFmt, type Fmt } from "./format";
import { navigate, toUrl, useRoute, withChanges, type ParamChanges } from "./router";
import { useStore, workspaceOf } from "./store";
import type { Account, Currency, DayKey, Prefs, Unit, Workspace } from "./types";

export interface View {
  path: string;
  params: URLSearchParams;
  workspace: Workspace;
  prefs: Prefs;
  today: DayKey;
  filters: Filters;
  range: Range;
  /** Accounts included in the view. */
  selected: Account[];
  currencies: Currency[];
  /** The selected accounts use more than one currency, so totals are in R. */
  mixed: boolean;
  unit: Unit;
  currency: Currency;
  fmt: Fmt;
  basis: { unit: Unit; band: number };
  /** Every closed trade in the workspace. */
  closed: ClosedTrade[];
  /** Closed trades in the selected accounts, before any other filter. */
  accountTrades: ClosedTrade[];
  /** Closed trades in view. */
  trades: ClosedTrade[];
  balances: Map<string, number>;
  setParams(changes: ParamChanges, opts?: { replace?: boolean; overlay?: boolean }): void;
  /** Link to another page that keeps the current filters. */
  href(path: string, extra?: ParamChanges): string;
}

const ViewContext = createContext<View | null>(null);

export function useView(): View {
  const view = useContext(ViewContext);
  if (!view) throw new Error("useView must be used inside ViewProvider");
  return view;
}

export function ViewProvider({ children }: { children: ReactNode }) {
  const { path, params } = useRoute();
  const workspace = useStore(workspaceOf);
  const prefs = useStore((s) => s.prefs);
  const today = useToday(prefs.timeZone);
  const { accounts, trades: saved } = workspace;

  const filters = useMemo(() => parseFilters(params), [params]);
  const range = useMemo(
    () => resolveRange(filters, today, prefs.weekStart),
    [filters, today, prefs.weekStart],
  );
  const closed = useMemo(
    () => closeTrades(saved, accounts, prefs.breakevenBand),
    [saved, accounts, prefs.breakevenBand],
  );
  const balances = useMemo(() => accountBalances(accounts, closed), [accounts, closed]);

  const selected = useMemo(() => {
    const picked = accounts.filter((a) => filters.accounts.includes(a.id));
    if (picked.length) return picked;
    // Passed, failed and deactivated accounts stay out of the totals until one
    // is picked by hand; with nothing active left, the journal shows them all.
    const live = accounts.filter(isActive);
    return live.length ? live : accounts;
  }, [accounts, filters.accounts]);
  const accountTrades = useMemo(() => {
    if (selected.length === accounts.length) return closed;
    const ids = new Set(selected.map((a) => a.id));
    return closed.filter((t) => ids.has(t.accountId));
  }, [closed, selected, accounts.length]);
  const trades = useMemo(
    () => accountTrades.filter((t) => matches(t, filters, range)),
    [accountTrades, filters, range],
  );

  const currencies = useMemo(() => [...new Set(selected.map((a) => a.currency))], [selected]);
  const mixed = currencies.length > 1;
  const unit: Unit = mixed ? "r" : filters.unit;
  const currency = currencies[0] ?? "USD";
  const fmt = useMemo(() => makeFmt(unit, currency), [unit, currency]);
  const basis = useMemo(() => ({ unit, band: prefs.breakevenBand }), [unit, prefs.breakevenBand]);

  const setParams = useCallback<View["setParams"]>(
    (changes, opts) => navigate(toUrl(path, withChanges(params, changes)), opts),
    [path, params],
  );
  const href = useCallback<View["href"]>(
    (to, extra = {}) => toUrl(to, withChanges(carry(params), extra)),
    [params],
  );

  const view = useMemo<View>(
    () => ({
      path,
      params,
      workspace,
      prefs,
      today,
      filters,
      range,
      selected,
      currencies,
      mixed,
      unit,
      currency,
      fmt,
      basis,
      closed,
      accountTrades,
      trades,
      balances,
      setParams,
      href,
    }),
    [
      path,
      params,
      workspace,
      prefs,
      today,
      filters,
      range,
      selected,
      currencies,
      mixed,
      unit,
      currency,
      fmt,
      basis,
      closed,
      accountTrades,
      trades,
      balances,
      setParams,
      href,
    ],
  );
  return <ViewContext.Provider value={view}>{children}</ViewContext.Provider>;
}
