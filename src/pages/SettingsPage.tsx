import { Check, ChevronDown, KeyRound, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useDialogs } from "../components/forms/dialogs";
import { HeaderBar } from "../components/shell/HeaderBar";
import {
  Button,
  ConfirmButton,
  Field,
  IconButton,
  Panel,
  PopoverPanel,
  Segmented,
  Tag,
} from "../components/ui";
import { cn } from "../utils/cn";
import { count, money } from "../lib/format";
import { fullTypeLabel, isActive, statusLabel, statusOf, statusTone } from "../lib/account";
import { AuthError, MIN_PASSWORD, changePassword, resetRecoveryCode, signOut, useAuth } from "../lib/auth";
import { backendConfigured, backendName } from "../lib/backend";
import { actions, useSyncState } from "../lib/store";
import {
  ACCOUNT_STATUSES,
  ACCOUNT_STATUS_LABELS,
  BG_TONES,
  CARD_STYLES,
  DASH_SIZES,
  RADII,
  ZONES,
  type Account,
  type Theme,
  type WeekStart,
} from "../lib/types";
import { useView } from "../lib/view";

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-t border-line px-4 py-3.5">
      <div className="min-w-52 flex-1">
        <p className="font-medium">{title}</p>
        <p className="text-[13px] text-pretty text-fg-2">{text}</p>
      </div>
      {children}
    </div>
  );
}

/** Active, passed, failed or switched off: changed in place from the list. */
function StatusMenu({ account }: { account: Account }) {
  const status = statusOf(account);
  const [open, setOpen] = useState(false);
  return (
    <PopoverPanel
      label={`Status of ${account.name}`}
      className="w-60 p-1.5"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button
          type="button"
          aria-label={`Status of ${account.name}: ${statusLabel(account)}`}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-line-strong px-2 text-[12px] font-medium text-fg-2 transition-colors hover:bg-raised hover:text-fg pointer-coarse:h-9"
        >
          {statusLabel(account)}
          <ChevronDown size={12} aria-hidden className="text-fg-3" />
        </button>
      }
    >
      <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-[0.06em] text-fg-3 uppercase">
        Account status
      </p>
      {ACCOUNT_STATUSES.map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => {
            actions.setAccountStatus(account.id, value);
            setOpen(false);
          }}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] hover:bg-raised"
        >
          <span>{ACCOUNT_STATUS_LABELS[value]}</span>
          {status === value && <Check size={14} className="text-accent-text" aria-hidden />}
        </button>
      ))}
      <p className="px-2.5 pt-1.5 pb-1 text-[12px] text-pretty text-fg-3">
        Only an active account counts towards the dashboard by default. Nothing is deleted.
      </p>
    </PopoverPanel>
  );
}

function AccountRow({ account }: { account: Account }) {
  const { balances, workspace } = useView();
  const { openAccount } = useDialogs();
  const [asking, setAsking] = useState(false);
  const n = workspace.trades.filter((t) => t.accountId === account.id).length;
  const active = isActive(account);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <p className={cn("truncate font-medium", !active && "text-fg-2")}>{account.name}</p>
          <Tag tone="quiet">{fullTypeLabel(account)}</Tag>
          {!active && <Tag tone={statusTone(account)}>{statusLabel(account)}</Tag>}
          <StatusMenu account={account} />
        </div>
        <p className="num text-[13px] text-fg-2">
          Started with {money(account.startingBalance, account.currency, { decimals: 0 })}, {count(n, "trade")}
        </p>
        {account.statusNote && !active && <p className="text-[12px] text-pretty text-fg-3">{account.statusNote}</p>}
      </div>
      {asking ? (
        <div className="flex gap-2">
          <Button onClick={() => actions.deleteAccount(account.id)}>
            Delete {n ? `with ${count(n, "trade")}` : "account"}
          </Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>
            Keep it
          </Button>
        </div>
      ) : (
        <>
          <p className="num font-medium">{money(balances.get(account.id) ?? 0, account.currency)}</p>
          <div className="flex">
            <IconButton label={`Edit ${account.name}`} onClick={() => openAccount(account)}>
              <Pencil size={15} aria-hidden />
            </IconButton>
            <IconButton label={`Delete ${account.name}`} onClick={() => setAsking(true)}>
              <Trash2 size={15} aria-hidden />
            </IconButton>
          </div>
        </>
      )}
    </li>
  );
}

export function SettingsPage() {
  const { prefs, workspace } = useView();
  const { openAccount } = useDialogs();
  const [band, setBand] = useState(String(prefs.breakevenBand));
  const parsed = Number(band.replace(",", "."));
  const bandOk = band.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 && parsed <= 1;
  const zoneLabel = (z: string) => z.split("/").pop()!.replace(/_/g, " ");

  return (
    <>
      <HeaderBar title="Settings" />
      <div className="grid max-w-3xl gap-3 px-4 pt-3 pb-6 @min-[60rem]/main:px-6">
        <AccountPanel />

        <Panel title="Display">
          <Row
            title="Theme"
            text="Saved for this account in this browser."
          >
            <Segmented
              label="Theme"
              value={prefs.theme}
              onChange={(theme: Theme) => actions.setPrefs({ theme })}
              options={(["dark", "light", "warm"] as Theme[]).map((t) => ({
                value: t,
                label: t[0].toUpperCase() + t.slice(1),
              }))}
            />
          </Row>
          <Row title="Week starts on" text="Sets the calendar, weekly bars and the This week filter.">
            <Segmented
              label="Week starts on"
              value={String(prefs.weekStart)}
              onChange={(v) => actions.setPrefs({ weekStart: Number(v) as WeekStart })}
              options={[
                { value: "1", label: "Monday" },
                { value: "0", label: "Sunday" },
                { value: "6", label: "Saturday" },
              ]}
            />
          </Row>
          <Row
            title="Time zone"
            text="Every date, time and session on screen is shown in this zone."
          >
            <select
              aria-label="Time zone"
              className="field w-56"
              value={prefs.timeZone}
              onChange={(e) => actions.setPrefs({ timeZone: e.target.value })}
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {zoneLabel(z)} ({z})
                </option>
              ))}
            </select>
          </Row>
        </Panel>

        <Panel title="Appearance">
          <Row
            title="Dashboard size"
            text={DASH_SIZES.find((d) => d.value === prefs.dashSize)?.hint ?? ""}
          >
            <Segmented
              label="Dashboard size"
              value={prefs.dashSize}
              onChange={(dashSize) => actions.setPrefs({ dashSize })}
              options={DASH_SIZES.map((d) => ({ value: d.value, label: d.label }))}
            />
          </Row>
          <Row title="Shape" text="Corner radius on cards, buttons and fields.">
            <Segmented
              label="Shape"
              value={String(prefs.radius)}
              onChange={(v) => actions.setPrefs({ radius: Number(v) })}
              options={RADII.map((r) => ({ value: String(r.value), label: r.label }))}
            />
          </Row>
          <Row title="Background" text="A tint over the theme's own colour.">
            <div className="flex gap-2.5">
              {BG_TONES.map((tone) => (
                <button
                  key={tone.value}
                  type="button"
                  aria-label={tone.label}
                  aria-pressed={prefs.bgTone === tone.value}
                  title={tone.label}
                  onClick={() => actions.setPrefs({ bgTone: tone.value })}
                  className={cn(
                    "size-9 rounded-full border-2 transition-transform pointer-coarse:size-10",
                    prefs.bgTone === tone.value
                      ? "border-accent scale-110"
                      : "border-line-strong hover:scale-105",
                  )}
                  style={{
                    background: tone.tint
                      ? `color-mix(in oklab, var(--bg) 76%, ${tone.tint} 24%)`
                      : "var(--bg)",
                  }}
                />
              ))}
            </div>
          </Row>
          <Row title="Cards" text="How far the panels stand off the page.">
            <Segmented
              label="Card style"
              value={prefs.cardStyle}
              onChange={(cardStyle) => actions.setPrefs({ cardStyle })}
              options={CARD_STYLES.map((c) => ({ value: c.value, label: c.label }))}
            />
          </Row>
        </Panel>

        <Panel title="Calculations">
          <div className="border-t border-line px-4 py-3.5">
            <Field
              label="Breakeven band, in R"
              className="max-w-xs"
              error={bandOk ? undefined : "Enter a number from 0 to 1"}
              hint={`Results within ${prefs.breakevenBand}R of zero count as breakeven, not as a win or a loss.`}
            >
              {(p) => (
                <input
                  {...p}
                  className="field"
                  inputMode="decimal"
                  value={band}
                  onChange={(e) => {
                    setBand(e.target.value);
                    const n = Number(e.target.value.replace(",", "."));
                    if (e.target.value.trim() && Number.isFinite(n) && n >= 0 && n <= 1)
                      actions.setPrefs({ breakevenBand: n });
                  }}
                />
              )}
            </Field>
          </div>
        </Panel>

        <Panel
          title="Accounts"
          actions={
            <Button variant="ghost" onClick={() => openAccount()}>
              <Plus size={15} aria-hidden />
              Add account
            </Button>
          }
        >
          <p className="px-4 pt-3 pb-2.5 text-[13px] text-pretty text-fg-2">
            Each account carries its own type, challenge phase and status. Marking one passed, failed or deactivated
            keeps every trade, but leaves it out of the dashboard until you tick it in the account picker.
          </p>
          {workspace.accounts.length ? (
            <>
              <ul>
                {workspace.accounts.filter(isActive).map((a) => (
                  <AccountRow key={a.id} account={a} />
                ))}
              </ul>
              {workspace.accounts.some((a) => !isActive(a)) && (
                <>
                  <p className="border-t border-line px-4 pt-3 pb-0.5 text-[11px] font-semibold tracking-[0.06em] text-fg-3 uppercase">
                    Passed, failed or deactivated
                  </p>
                  <ul>
                    {workspace.accounts
                      .filter((a) => !isActive(a))
                      .map((a) => (
                        <AccountRow key={a.id} account={a} />
                      ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p className="px-4 pb-4 text-fg-2">No accounts yet.</p>
          )}
        </Panel>

        <Panel title="Instruments">
          <Row
            title="Your own instruments"
            text={
              prefs.instruments.length
                ? "Any symbol this journal does not carry. Add or edit them from Other, beside the instrument in Add trade."
                : "Nothing added yet. In Add trade, tap Other beside the instrument to define a symbol this journal does not carry."
            }
          >
            <span className="text-[12.5px] text-fg-3">
              {count(prefs.instruments.length, "instrument")}
            </span>
          </Row>
          {prefs.instruments.map((i) => (
            <Row
              key={i.symbol}
              title={i.symbol}
              text={`${i.pointValue} per 1.00 move · counted in ${i.unit}`}
            >
              <Button
                variant="ghost"
                className="gap-1.5"
                aria-label={`Remove ${i.symbol}`}
                onClick={() =>
                  actions.setPrefs({ instruments: prefs.instruments.filter((c) => c.symbol !== i.symbol) })
                }
              >
                <Trash2 size={13} aria-hidden />
                Remove
              </Button>
            </Row>
          ))}
        </Panel>

        <Panel title="Journal">
          <Row
            title="Erase journal"
            text={`${count(workspace.trades.length, "trade")} and ${count(Object.keys(workspace.journal).length, "journal entry", "journal entries")} saved in this browser.`}
          >
            <ConfirmButton
              label="Erase everything"
              sure="Erase for good"
              variant="ghost"
              onConfirm={() => actions.clearWorkspace()}
            />
          </Row>
        </Panel>
      </div>
    </>
  );
}

/** Who is signed in, where the journal is saved, and the way out. */
function AccountPanel() {
  const user = useAuth();
  const sync = useSyncState();
  if (!user) return null;

  const created = user.createdAt ? new Date(user.createdAt) : null;
  const sinceLabel =
    created && !Number.isNaN(created.getTime())
      ? created.toLocaleDateString(undefined, { month: "short", year: "numeric" })
      : null;

  const syncLine =
    !backendConfigured
      ? "Saved in this browser."
      : sync.status === "error"
        ? `Not saved: ${sync.message ?? "the server could not be reached"}. Your edits are still on this device.`
        : sync.status === "saving"
          ? "Saving to your account…"
          : sync.status === "saved"
            ? `Saved to ${backendName}${sync.at ? ` at ${new Date(sync.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}` : ""}.`
            : "Signed in. Changes save as you go.";

  return (
    <Panel title="Account">
      <Row title={user.name} text={`${user.email}${sinceLabel ? ` · journal created ${sinceLabel}` : ""}`}>
        <Button onClick={() => void signOut()} className="gap-1.5">
          <LogOut size={14} aria-hidden />
          Sign out
        </Button>
      </Row>
      <ChangePasswordRow />
      <RecoveryRow />
      <div className="border-t border-line px-4 py-3">
        <p
          role="status"
          className={cn(
            "flex items-center gap-1.5 text-[12.5px]",
            sync.status === "error" ? "text-fg" : "text-fg-2",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              sync.status === "error"
                ? "bg-accent"
                : sync.status === "saving"
                  ? "bg-fg-3"
                  : backendConfigured
                    ? "bg-profit"
                    : "bg-fg-3",
            )}
          />
          {syncLine}
        </p>
        <p className="mt-2 text-[12px] leading-relaxed text-pretty text-fg-3">
          {backendConfigured
            ? `This journal is also kept in ${backendName}, so the same account opens it on another device. It is still worth keeping a backup from Your data.`
            : "Accounts and trades are stored in this browser only, and this account keeps its own journal separate from anyone else's on the device. Download a copy from Your data before clearing site data or moving to another computer."}
        </p>
      </div>
    </Panel>
  );
}

/**
 * The recovery code, and the way to replace one that has been lost. A code is
 * shown once at sign-up, so being able to mint a new one is the safety net for
 * the safety net.
 */
function RecoveryRow() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function close() {
    setOpen(false);
    setCurrent("");
    setError(null);
    setIssued(null);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      setIssued(await resetRecoveryCode(current));
      setCurrent("");
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-line px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium">Recovery code</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-pretty text-fg-3">
            The one way back in if the password is forgotten. Shown once, never emailed.
          </p>
        </div>
        {!open && (
          <Button onClick={() => setOpen(true)} className="shrink-0">
            New code
          </Button>
        )}
      </div>

      {open && (
        <div className="mt-3">
          {issued ? (
            <div className="grid gap-2">
              <div className="rounded-lg border border-line-strong bg-raised px-3 py-2.5">
                <p className="text-[11.5px] font-medium tracking-wide text-fg-3 uppercase">New recovery code</p>
                <p role="status" className="num mt-1 text-[17px] font-semibold tracking-[0.18em]">
                  {issued}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    void navigator.clipboard?.writeText(issued).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    );
                  }}
                >
                  {copied ? "Copied" : "Copy code"}
                </Button>
                <Button onClick={close}>Done</Button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-pretty text-fg-3">
                The previous code no longer works. Keep this one somewhere other than this browser.
              </p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-2">
              <Field label="Current password">
                {(p) => (
                  <input
                    {...p}
                    className="field"
                    type="password"
                    autoComplete="current-password"
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                    placeholder="••••••••"
                  />
                )}
              </Field>
              {error && (
                <p role="alert" className="text-[12px] text-pretty text-fg">
                  {error}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? "Working…" : "Issue a new code"}
                </Button>
                <Button type="button" variant="ghost" onClick={close}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Changing the password from inside the journal. The current password is always
 * checked first, against the stored hash, so a walk-past on an unlocked machine
 * cannot lock the owner out.
 */
function ChangePasswordRow() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function reset() {
    setCurrent("");
    setNext("");
    setConfirm("");
    setError(null);
    setBusy(false);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setDone(null);
    if (!current) {
      setError("Enter your current password.");
      return;
    }
    if (next && next.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for the new password.`);
      return;
    }
    if (next !== confirm) {
      setError("The two new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const message = await changePassword({ current, next, confirm });
      setDone(message);
      reset();
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof AuthError ? caught.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-line px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <div className="min-w-52 flex-1">
          <p className="font-medium">Password</p>
          <p className="text-[13px] text-pretty text-fg-2">
            Change the password for this account. Your current one is checked first.
          </p>
        </div>
        <Button
          onClick={() => {
            setOpen((o) => !o);
            reset();
            setDone(null);
          }}
          aria-expanded={open}
          className="gap-1.5"
        >
          <KeyRound size={14} aria-hidden />
          {open ? "Cancel" : "Change password"}
        </Button>
      </div>

      {done && (
        <p
          role="status"
          className="mt-3 rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
        >
          {done}
        </p>
      )}

      {open && (
        <form noValidate onSubmit={onSubmit} className="mt-3.5 grid max-w-md gap-3">
          <Field label="Current password">
            {(p) => (
              <input
                {...p}
                className="field"
                type="password"
                value={current}
                autoComplete="current-password"
                autoFocus
                onChange={(e) => setCurrent(e.target.value)}
                placeholder="••••••••"
              />
            )}
          </Field>
          <Field label="New password" hint={`At least ${MIN_PASSWORD} characters.`}>
            {(p) => (
              <input
                {...p}
                className="field"
                type="password"
                value={next}
                autoComplete="new-password"
                onChange={(e) => setNext(e.target.value)}
                placeholder="••••••••"
              />
            )}
          </Field>
          <Field label="Repeat new password">
            {(p) => (
              <input
                {...p}
                className="field"
                type="password"
                value={confirm}
                autoComplete="new-password"
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
              />
            )}
          </Field>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-line-strong bg-raised px-3 py-2 text-[12.5px] text-pretty text-fg"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving…" : "Save new password"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); reset(); }}>
              Cancel
            </Button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-pretty text-fg-3">
            Forgotten the current one? Sign out and use “Forgot password?” on the sign-in screen with your recovery
            code.
          </p>
        </form>
      )}
    </div>
  );
}
