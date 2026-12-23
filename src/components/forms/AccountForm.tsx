import { useState, type FormEvent, type ReactNode } from "react";
import { money } from "../../lib/format";
import { actions, useStore, workspaceOf } from "../../lib/store";
import { CURRENCIES, type Account, type Currency } from "../../lib/types";
import { Button, Field } from "../ui";

export const readNumber = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

/** Trades belong to an account, so the first one is created before anything else. */
export function NeedsAccount({ children }: { children: ReactNode }) {
  const { accounts } = useStore(workspaceOf);
  if (accounts.length) return children;
  return (
    <div className="grid gap-4">
      <p className="text-pretty text-fg-2">
        Create an account first. Every trade belongs to one, and balances are measured from its starting balance.
      </p>
      <AccountForm submitLabel="Create account and continue" onDone={() => {}} />
    </div>
  );
}

export function AccountForm({
  account,
  submitLabel = account ? "Save account" : "Create account",
  onDone,
}: {
  account?: Account;
  submitLabel?: string;
  onDone: (id: string) => void;
}) {
  const [name, setName] = useState(account?.name ?? "");
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? "USD");
  const [balance, setBalance] = useState(account ? String(account.startingBalance) : "");
  const [riskPct, setRiskPct] = useState(String(account?.defaultRiskPct ?? 1));
  const [tried, setTried] = useState(false);

  const start = readNumber(balance);
  const pct = readNumber(riskPct);
  const errors = {
    name: name.trim() ? undefined : "Give the account a name",
    balance: start !== null && start > 0 ? undefined : "Enter the balance you started with",
    risk: pct !== null && pct > 0 && pct <= 100 ? undefined : "Enter a percentage above zero",
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (errors.name || errors.balance || errors.risk) return;
    onDone(
      actions.saveAccount({
        id: account?.id,
        name: name.trim(),
        currency,
        startingBalance: start!,
        defaultRiskPct: pct!,
      }),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Field label="Account name" error={tried ? errors.name : undefined}>
        {(p) => (
          <input
            {...p}
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Futures"
            autoComplete="off"
          />
        )}
      </Field>
      <div className="grid grid-cols-[7rem_1fr] gap-3">
        <Field label="Currency">
          {(p) => (
            <select {...p} className="field" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Starting balance" error={tried ? errors.balance : undefined}>
          {(p) => (
            <input
              {...p}
              className="field"
              inputMode="decimal"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="25,000"
              autoComplete="off"
            />
          )}
        </Field>
      </div>
      <Field
        label="Usual risk per trade, %"
        error={tried ? errors.risk : undefined}
        hint={
          start && pct
            ? `Used for R when a trade has no stop: ${money((start * pct) / 100, currency)} here.`
            : "Used to work out R when a trade has no stop."
        }
      >
        {(p) => (
          <input
            {...p}
            className="field"
            inputMode="decimal"
            value={riskPct}
            onChange={(e) => setRiskPct(e.target.value)}
            autoComplete="off"
          />
        )}
      </Field>
      <Button type="submit" variant="primary" className="justify-self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
