import {
  ACCOUNT_KIND_LABELS,
  ACCOUNT_STATUS_LABELS,
  PROP_PHASE_LABELS,
  type Account,
  type AccountKind,
  type AccountStatus,
  type PropPhase,
} from "./types";

/**
 * Accounts saved before kinds and phases existed have neither, so every reader
 * goes through these helpers instead of touching the optional fields.
 */

export const kindOf = (a: Account): AccountKind => a.kind ?? "real";

export const phaseOf = (a: Account): PropPhase | null =>
  kindOf(a) === "prop" ? (a.phase ?? "phase1") : null;

export const statusOf = (a: Account): AccountStatus => a.status ?? "active";

export const isActive = (a: Account) => statusOf(a) === "active";
export const isFinished = (a: Account) => !isActive(a);

export const statusLabel = (a: Account) => ACCOUNT_STATUS_LABELS[statusOf(a)];

/** Badge tone for a status. Green and red stay reserved for profit and loss. */
export const statusTone = (a: Account): "accent" | "neutral" | "muted" => {
  switch (statusOf(a)) {
    case "passed":
      return "accent";
    case "failed":
      return "neutral";
    default:
      return "muted";
  }
};

const text = (v?: string) => v?.trim() || null;

export const kindLabel = (a: Account) =>
  kindOf(a) === "other" ? (text(a.kindLabel) ?? "Other") : ACCOUNT_KIND_LABELS[kindOf(a)];

export const phaseLabel = (a: Account): string | null => {
  const phase = phaseOf(a);
  if (!phase) return null;
  return phase === "other" ? (text(a.phaseLabel) ?? "Other phase") : PROP_PHASE_LABELS[phase];
};

/** "Real", "Demo", "Prop firm · Phase 2", or the trader's own words. */
export const typeLabel = (a: Account) => [kindLabel(a), phaseLabel(a)].filter(Boolean).join(" · ");

export const firmLabel = (a: Account) => (kindOf(a) === "prop" ? text(a.firm) : null);

/** The type with the firm in front: "FTMO · Prop firm · Phase 1". */
export const fullTypeLabel = (a: Account) => [firmLabel(a), typeLabel(a)].filter(Boolean).join(" · ");

/** One line for a picker: the name, what the account is, and whether it is closed. */
export const accountOption = (a: Account) =>
  `${a.name} — ${typeLabel(a)} (${a.currency})${isActive(a) ? "" : ` · ${statusLabel(a).toLowerCase()}`}`;

/**
 * Drops fields that do not belong to the chosen kind, and falls back to the
 * defaults, so the saved account always means exactly what the form showed.
 */
export function normalizeAccount(account: Account): Account {
  const kind: AccountKind = account.kind ?? "real";
  const next: Account = { ...account, kind, status: account.status ?? "active" };

  if (kind !== "prop") {
    delete next.phase;
    delete next.phaseLabel;
    delete next.firm;
  } else {
    next.phase = next.phase ?? "phase1";
    if (next.phase !== "other") delete next.phaseLabel;
  }
  if (kind !== "other") delete next.kindLabel;

  // The note outlives the status, so reactivating an account does not lose it.
  if (next.kindLabel) next.kindLabel = next.kindLabel.trim();
  if (next.phaseLabel) next.phaseLabel = next.phaseLabel.trim();
  if (next.firm) next.firm = next.firm.trim();
  if (next.statusNote) next.statusNote = next.statusNote.trim();

  if (!next.kindLabel) delete next.kindLabel;
  if (!next.phaseLabel) delete next.phaseLabel;
  if (!next.firm) delete next.firm;
  if (!next.statusNote) delete next.statusNote;

  return next;
}
