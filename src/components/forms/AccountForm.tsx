import { useState, type FormEvent, type ReactNode } from "react";
import { kindOf, phaseOf, statusOf } from "../../lib/account";
import { money } from "../../lib/format";
import { actions } from "../../lib/store";
import {
  ACCOUNT_KINDS,
  ACCOUNT_KIND_LABELS,
  ACCOUNT_STATUSES,
  ACCOUNT_STATUS_LABELS,
  CURRENCIES,
  PROP_PHASES,
  PROP_PHASE_LABELS,
  type Account,
  type AccountKind,
  type AccountStatus,
  type Currency,
  type PropPhase,
} from "../../lib/types";
import { Button, Field, Segmented } from "../ui";

export const readNumber = (raw: string): number | null => {
  const cleaned = raw.trim().replace(/\s/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

/** A caption over a control that is a group of buttons rather than one input. */
function Labeled({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[13px] font-medium text-fg-2">{label}</p>
      {children}
      {hint && <p className="mt-1 text-[12px] text-pretty text-fg-3">{hint}</p>}
    </div>
  );
}

const KIND_HINTS: Record<AccountKind, string> = {
  real: "Your own money, live in the market.",
  prop: "A challenge, evaluation or funded account run by a firm.",
  demo: "Practice money, kept apart from your real results.",
  other: "Anything else: a paper account, a family account, a second broker.",
};

const STATUS_HINTS: Record<AccountStatus, string> = {
  active: "In the dashboard and pickers, ready for new trades.",
  passed: "The challenge is done. The account and its trades stay, but it sits outside the dashboard until you pick it.",
  failed: "The challenge is over. The trades are kept for the lessons, without being counted as current.",
  deactivated: "Switched off for now. Nothing is deleted and you can turn it back on at any time.",
};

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
  const [kind, setKind] = useState<AccountKind>(account ? kindOf(account) : "real");
  const [kindLabel, setKindLabel] = useState(account?.kindLabel ?? "");
  const [firm, setFirm] = useState(account?.firm ?? "");
  const [phase, setPhase] = useState<PropPhase>(account ? (phaseOf(account) ?? "phase1") : "phase1");
  const [phaseLabel, setPhaseLabel] = useState(account?.phaseLabel ?? "");
  const [currency, setCurrency] = useState<Currency>(account?.currency ?? "USD");
  const [balance, setBalance] = useState(account ? String(account.startingBalance) : "");
  const [riskPct, setRiskPct] = useState(String(account?.defaultRiskPct ?? 1));
  const [status, setStatus] = useState<AccountStatus>(account ? statusOf(account) : "active");
  const [statusNote, setStatusNote] = useState(account?.statusNote ?? "");
  const [tried, setTried] = useState(false);

  const start = readNumber(balance);
  const pct = readNumber(riskPct);
  const errors = {
    name: name.trim() ? undefined : "Give the account a name",
    kind:
      kind === "other" && !kindLabel.trim() ? "Name the kind of account, for example Paper" : undefined,
    phase:
      kind === "prop" && phase === "other" && !phaseLabel.trim()
        ? "Name the phase, for example Phase 3 or Verification"
        : undefined,
    balance: start !== null && start > 0 ? undefined : "Enter the balance you started with",
    risk: pct !== null && pct > 0 && pct <= 100 ? undefined : "Enter a percentage above zero",
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (errors.name || errors.kind || errors.phase || errors.balance || errors.risk) return;
    onDone(
      actions.saveAccount({
        id: account?.id,
        name: name.trim(),
        currency,
        startingBalance: start!,
        defaultRiskPct: pct!,
        kind,
        kindLabel: kind === "other" ? kindLabel.trim() : undefined,
        firm: kind === "prop" ? firm.trim() || undefined : undefined,
        phase: kind === "prop" ? phase : undefined,
        phaseLabel: kind === "prop" && phase === "other" ? phaseLabel.trim() : undefined,
        status,
        statusNote: statusNote.trim() || undefined,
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
            placeholder={kind === "prop" ? "FTMO 100K" : "Futures"}
            autoComplete="off"
          />
        )}
      </Field>

      <Labeled label="Account type" hint={KIND_HINTS[kind]}>
        <Segmented
          label="Account type"
          stretch
          className="max-w-full overflow-x-auto"
          value={kind}
          onChange={setKind}
          options={ACCOUNT_KINDS.map((k) => ({
            value: k,
            label: k === "prop" ? "Prop firm" : ACCOUNT_KIND_LABELS[k],
          }))}
        />
      </Labeled>

      {kind === "other" && (
        <Field
          label="Your own name for this kind"
          error={tried ? errors.kind : undefined}
          hint="Shown on the account wherever its type appears."
        >
          {(p) => (
            <input
              {...p}
              className="field"
              value={kindLabel}
              onChange={(e) => setKindLabel(e.target.value)}
              placeholder="Paper trading"
              autoComplete="off"
            />
          )}
        </Field>
      )}

      {kind === "prop" && (
        <div className="grid gap-4 rounded-card border border-line bg-sunken/60 p-3">
          <Field label="Firm" hint="Optional: FTMO, Topstep, MyFundedFX, your own note.">
            {(p) => (
              <input
                {...p}
                className="field"
                value={firm}
                onChange={(e) => setFirm(e.target.value)}
                placeholder="FTMO"
                autoComplete="off"
              />
            )}
          </Field>
          <Labeled
            label="Which phase are you at"
            hint="Passed or failed? Set the status below instead of editing the phase."
          >
            <Segmented
              label="Challenge phase"
              stretch
              className="max-w-full overflow-x-auto"
              value={phase}
              onChange={setPhase}
              options={PROP_PHASES.map((p) => ({
                value: p,
                label: p === "live" ? "Live" : p === "other" ? "Other" : PROP_PHASE_LABELS[p],
              }))}
            />
          </Labeled>
          {phase === "other" && (
            <Field label="Name this phase" error={tried ? errors.phase : undefined}>
              {(p) => (
                <input
                  {...p}
                  className="field"
                  value={phaseLabel}
                  onChange={(e) => setPhaseLabel(e.target.value)}
                  placeholder="Phase 3 or Verification"
                  autoComplete="off"
                />
              )}
            </Field>
          )}
        </div>
      )}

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

      <div className="grid gap-3 rounded-card border border-line bg-sunken/60 p-3">
        <Labeled label="Status" hint={STATUS_HINTS[status]}>
          <Segmented
            label="Account status"
            stretch
            className="max-w-full overflow-x-auto"
            value={status}
            onChange={setStatus}
            options={ACCOUNT_STATUSES.map((s) => ({ value: s, label: ACCOUNT_STATUS_LABELS[s] }))}
          />
        </Labeled>
        {(status !== "active" || statusNote.trim() !== "") && (
          <Field label="What happened" hint="Optional. Kept with the account for the review later.">
            {(p) => (
              <input
                {...p}
                className="field"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={status === "failed" ? "Hit the 5% daily loss limit" : "Passed with 12% in 9 days"}
                autoComplete="off"
              />
            )}
          </Field>
        )}
      </div>

      <Button type="submit" variant="primary" className="justify-self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
