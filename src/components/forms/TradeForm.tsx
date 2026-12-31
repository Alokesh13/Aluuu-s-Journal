import { ArrowDownRight, ArrowUpRight, ImagePlus, Plus, X } from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { accountOption, isFinished, statusLabel } from "../../lib/account";
import { zonedTime } from "../../lib/dates";
import { currencySymbol, money, plainNumber, price, rMultiple } from "../../lib/format";
import { accountBalances, closeTrades } from "../../lib/calc";
import { bytesOf, readImage, shotsRoom, useNotice, type Shots } from "../../lib/image";
import { actions, workspaceOf, useStore } from "../../lib/store";
import { toast } from "../../lib/toast";
import { instrumentFor, unitFor } from "../../lib/instruments";
import { FEELINGS, MISTAKES, type DayKey, type LocalTime, type Outcome, type Side, type Trade } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Button, Field, Segmented, Switch, TogglePill } from "../ui";
import { InstrumentPicker } from "./InstrumentPicker";
import { readNumber } from "./AccountForm";

// Hours in the trader's own zone. Asian runs past midnight, so it wraps.
const SESSIONS = [
  { label: "Asian", from: 17, to: 3 },
  { label: "London", from: 3, to: 8 },
  { label: "New York", from: 8, to: 17 },
];

/** Which session a trade opened in, read off the opening time. */
const sessionOf = (time: LocalTime) => {
  const hour = Number(time.slice(11, 13));
  return SESSIONS.find((s) =>
    s.from < s.to ? hour >= s.from && hour < s.to : hour >= s.from || hour < s.to,
  )?.label;
};

const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
const round4 = (v: number) => Number(v.toFixed(4));
const round2 = (v: number) => Math.round(v * 100) / 100;

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card px-4 pt-3.5 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5">
        <h3 className="text-[14px] font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  suffix,
  placeholder,
  readOnly,
  onBlur,
  list,
  inputMode = "decimal",
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  value: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  list?: string;
  suffix?: string;
  placeholder?: string;
  readOnly?: boolean;
  inputMode?: "decimal" | "text";
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(p) => (
        <div className="relative">
          <input
            {...p}
            className={cn("field", suffix && "pr-12", inputMode === "text" && "uppercase placeholder:normal-case")}
            inputMode={inputMode}
            value={value}
            readOnly={readOnly}
            placeholder={placeholder}
            autoComplete="off"
            list={list}
            onChange={(e) => onChange?.(inputMode === "text" ? e.target.value.toUpperCase() : e.target.value)}
            onBlur={onBlur}
          />
          {suffix && (
            <span className="pointer-events-none absolute inset-y-0 right-3 my-auto h-fit text-[13px] text-fg-3">
              {suffix}
            </span>
          )}
        </div>
      )}
    </Field>
  );
}

/** Entry, stop, target and exit laid out against each other, to scale. */
function PriceLadder({
  marks,
}: {
  marks: { label: string; value: number; color: string }[];
}) {
  if (!marks.length)
    return (
      <p className="grid h-32 place-items-center rounded-lg bg-sunken px-4 text-center text-[13px] text-fg-2">
        Enter the prices and the trade is drawn here to scale.
      </p>
    );
  const values = marks.map((m) => m.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = (high - low) * 0.22 || Math.abs(high) * 0.001 || 1;
  const top = high + pad;
  const bottom = low - pad;
  const at = (v: number) => ((top - v) / (top - bottom)) * 100;
  const order = [...marks].sort((a, b) => b.value - a.value);
  return (
    <div className="flex h-32 gap-3 rounded-lg bg-sunken p-3">
      <div className="relative w-4 shrink-0" aria-hidden>
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-line-strong" />
        {marks.map((m) => (
          <span
            key={m.label}
            className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-sunken"
            style={{ top: `${at(m.value)}%`, background: m.color }}
          />
        ))}
      </div>
      <ul className="grid min-w-0 flex-1 content-between gap-1">
        {order.map((m) => (
          <li key={m.label} className="flex items-baseline justify-between gap-2 text-[13px]">
            <span style={{ color: m.color }}>{m.label}</span>
            <span className="num truncate">{price(m.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShotZone({
  label,
  value,
  onPick,
  onClear,
}: {
  label: string;
  value?: string;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPick(file);
    e.target.value = "";
  };
  return (
    <div
      className={cn(
        "relative grid min-h-36 place-items-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors",
        over ? "border-accent bg-accent-soft" : "border-line-strong",
        value && "border-solid p-0",
      )}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) onPick(file);
      }}
    >
      {value ? (
        <>
          <img src={value} alt={label} className="h-full max-h-56 w-full rounded-lg object-cover" />
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove ${label}`}
            className="absolute top-2 right-2 grid size-7 place-items-center rounded-md bg-card/90 text-fg-2 hover:text-fg"
          >
            <X size={15} aria-hidden />
          </button>
        </>
      ) : (
        <button type="button" onClick={() => input.current?.click()} className="grid justify-items-center gap-1.5">
          <ImagePlus size={20} strokeWidth={1.6} className="text-fg-3" aria-hidden />
          <span className="text-[14px] font-medium">{label}</span>
          <span className="text-[13px] text-fg-3">Click, drop a file, or paste</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" className="sr-only" onChange={take} tabIndex={-1} />
    </div>
  );
}

export function TradeForm({
  trade,
  day,
  onDone,
}: {
  trade?: Trade;
  day?: DayKey;
  onDone: () => void;
}) {
  const [cycle, setCycle] = useState(0);
  return (
    // "Save and add another" remounts this with the dialog still open.
    <TradeEditor
      key={cycle}
      trade={trade}
      day={day}
      onDone={(again) => (again ? setCycle((c) => c + 1) : onDone())}
    />
  );
}

function TradeEditor({
  trade,
  day,
  onDone,
}: {
  trade?: Trade;
  day?: DayKey;
  onDone: (again: boolean) => void;
}) {
  const { selected, prefs } = useView();
  const workspace = useStore(workspaceOf);
  const { accounts } = workspace;
  const notice = useNotice();
  const now = zonedTime(new Date(), prefs.timeZone);

  const [accountId, setAccountId] = useState(trade?.accountId ?? selected[0]?.id ?? "");
  const account = accounts.find((a) => a.id === accountId);
  const [symbol, setSymbol] = useState(trade?.symbol ?? "");
  const [side, setSide] = useState<Side>(trade?.side ?? "long");
  const [setup, setSetup] = useState(trade?.setup ?? "");
  const [openedAt, setOpenedAt] = useState(trade?.openedAt ?? (day ? `${day}T09:30` : now));
  const [closedAt, setClosedAt] = useState(trade ? (trade.closedAt ?? "") : day ? `${day}T10:00` : now);
  const [entry, setEntry] = useState(text(trade?.entry));
  const [exit, setExit] = useState(text(trade?.exit));
  const [stop, setStop] = useState(text(trade?.stop));
  const [target, setTarget] = useState(text(trade?.takeProfit));
  const [quantity, setQuantity] = useState(text(trade?.quantity) || "1");
  const [fees, setFees] = useState(text(trade?.fees) || "0");
  // Risk is typed either as a share of the balance (the default) or as money.
  const [riskMode, setRiskMode] = useState<"pct" | "amount">(
    trade?.riskPct !== undefined && trade.riskPct > 0 ? "pct" : trade?.risk !== undefined ? "amount" : "pct",
  );
  const [riskText, setRiskText] = useState(
    trade?.riskPct !== undefined && trade.riskPct > 0 ? text(trade.riskPct) : text(trade?.risk),
  );
  // Recorded with the trade for the CSV export and for trades imported without a
  // P&L. Never shown, and never used to size a position.
  const [pointValue, setPointValue] = useState(text(trade?.pointValue) || "1");
  const [lotSize, setLotSize] = useState(String(trade?.lotSize ?? 1));
  const [followedPlan, setFollowedPlan] = useState(trade?.followedPlan ?? true);
  const [mistakes, setMistakes] = useState<string[]>(trade?.mistakes ?? []);
  const [feelings, setFeelings] = useState<string[]>(trade?.feelings ?? []);
  const [custom, setCustom] = useState("");
  const [note, setNote] = useState(trade?.note ?? "");
  const [shots, setShots] = useState<Shots>(trade?.screenshots ?? {});
  const [netText, setNetText] = useState(trade?.net !== undefined ? String(trade.net) : "");
  const [result, setResult] = useState<Outcome>(trade?.result ?? "win");
  const [resultTouched, setResultTouched] = useState(!!trade?.result);
  const [beSign, setBeSign] = useState<"-" | "+" | "0">(
    trade?.result === "even" ? (trade.net === 0 ? "0" : (trade.net ?? 0) < 0 ? "-" : "+") : "+",
  );
  const [tried, setTried] = useState(false);
  const customInstruments = useStore((s) => s.prefs.instruments);
  const keepOpen = useRef(false);

  const n = {
    entry: readNumber(entry),
    exit: readNumber(exit),
    stop: readNumber(stop),
    target: readNumber(target),
    qty: readNumber(quantity),
  };
  const feeTotal = Math.abs(readNumber(fees) ?? 0);
  const stopDistance =
    n.entry !== null && n.stop !== null && n.entry !== n.stop ? Math.abs(n.entry - n.stop) : null;
  // Everything about size and risk is typed by the trader. The one exception is
  // the risk itself: a percentage is turned into money against the balance, and
  // the money is what the trade stores.
  const size = n.qty;
  const balance = useMemo(() => {
    if (!account) return 0;
    const others = workspace.trades.filter((t) => t.id !== trade?.id);
    const closed = closeTrades(others, accounts, prefs.breakevenBand);
    return accountBalances(accounts, closed).get(accountId) ?? account.startingBalance;
  }, [accounts, workspace.trades, accountId, account, trade?.id, prefs.breakevenBand]);
  const riskPctValue = Math.max(0, readNumber(riskText) ?? 0);
  const atRisk =
    riskMode === "pct" ? round2((riskPctValue / 100) * balance) : Math.abs(readNumber(riskText) ?? 0);
  const shareOfBalance = balance > 0 ? round2((atRisk / balance) * 100) : null;
  const unitLabel = unitFor(symbol);
  const plannedRR =
    n.target !== null && n.entry !== null && stopDistance ? Math.abs(n.target - n.entry) / stopDistance : null;

  const typedNet = netText.trim() ? readNumber(netText) : null;
  // Prices are recorded, but they never decide the P&L: the trader types it.
  const net = typedNet;
  // The amount to re-sign when the Result switch is used: what is typed, else
  // the last amount that was.
  const amount = useRef(0);
  const magnitude = (() => {
    const fromText = typedNet !== null && typedNet !== 0 ? Math.abs(typedNet) : null;
    const value = fromText ?? amount.current;
    if (value) amount.current = value;
    return value;
  })();
  const r = net !== null && atRisk > 0 ? net / atRisk : null;
  const shownResult: Outcome = resultTouched
    ? result
    : net !== null
      ? net > 0
        ? "win"
        : net < 0
          ? "loss"
          : "even"
      : "win";

  /** Sets the sign of whatever amount is in play, then remembers the choice. */
  const applyResult = (next: Outcome) => {
    setResult(next);
    setResultTouched(true);
    if (!magnitude) return;
    setNetText(
      String(
        next === "loss"
          ? -magnitude
          : next === "even"
            ? beSign === "0"
              ? 0
              : beSign === "-"
                ? -magnitude
                : magnitude
            : magnitude,
      ),
    );
  };

  const applyBeSign = (sign: "-" | "+" | "0") => {
    setBeSign(sign);
    if (shownResult !== "even" || !magnitude) return;
    setResultTouched(true);
    setNetText(String(sign === "0" ? 0 : sign === "-" ? -magnitude : magnitude));
  };

  /**
   * Picking an instrument records the symbol, and quietly notes how that
   * instrument is measured. Neither number is shown, and neither touches the
   * size, the risk or the P&L.
   */
  const applySymbol = (value: string) => {
    const next = value.toUpperCase();
    setSymbol(next);
    const known = instrumentFor(next);
    if (!known) return;
    setPointValue(String(known.pointValue));
    setLotSize(String(known.lotSize));
  };

  const setups = [...new Set(workspace.trades.map((t) => t.setup))].sort();
  const tags = [...new Set([...MISTAKES, ...workspace.trades.flatMap((t) => t.mistakes), ...mistakes])];

  const errors = {
    account: account ? undefined : "Choose an account",
    symbol: symbol.trim() ? undefined : "Enter a symbol",
    opened: openedAt ? undefined : "Enter when it opened",
    closed:
      closedAt && openedAt && closedAt < openedAt
        ? "This is before the trade opened"
        : (exit.trim() || netText.trim()) && !closedAt
          ? "Add when it closed"
          : undefined,
    entry: n.entry !== null && n.entry > 0 ? undefined : "Enter the entry price",
    exit: exit.trim() && n.exit === null ? "This is not a number" : undefined,
    stop:
      stop.trim() && n.stop === null
        ? "This is not a number"
        : n.stop !== null && n.entry !== null && n.stop === n.entry
          ? "The stop cannot equal the entry"
          : undefined,
    target:
      target.trim() && n.target === null
        ? "This is not a number"
        : n.target !== null && n.entry !== null && n.target === n.entry
          ? "The target cannot equal the entry"
          : undefined,
    size: size !== null && size > 0 ? undefined : "Enter a size above zero",
    risk: riskText.trim() && atRisk <= 0 ? "Enter a risk above zero" : undefined,
    net:
      exit.trim() && typedNet === null
        ? "Enter the net P&L for this trade"
        : undefined,
  };
  // Editing a trade must not quietly rewrite the money that was recorded: a
  // percentage is stored as money against the balance of the day it was entered,
  // so it is only recomputed when the percentage itself was touched.
  const riskTouched =
    trade === undefined ||
    (riskMode === "pct"
      ? trade.riskPct === undefined || riskPctValue !== trade.riskPct
      : Math.abs(readNumber(riskText) ?? 0) !== Math.abs(trade.risk ?? 0));
  const valid = Object.values(errors).every((e) => !e);
  const show = (key: keyof typeof errors) => (tried ? errors[key] : undefined);

  const payload: Omit<Trade, "id"> | null = valid
    ? {
        accountId,
        symbol: symbol.trim().toUpperCase(),
        side,
        setup: setup.trim() || "No setup",
        openedAt,
        // A trade is closed when it has an exit price or a P&L. The P&L alone
        // is enough — prices are optional now.
        closedAt: n.exit !== null || typedNet !== null ? closedAt : null,
        quantity: Math.max(1, round4(size ?? 0)),
        pointValue: Math.max(0, readNumber(pointValue) ?? 1) || 1,
        lotSize: Math.max(0, readNumber(lotSize) ?? 1) || 1,
        entry: n.entry!,
        exit: n.exit,
        stop: n.stop,
        takeProfit: n.target ?? undefined,
        fees: feeTotal,
        followedPlan,
        mistakes,
        net: netText.trim() ? (readNumber(netText) ?? undefined) : undefined,
        risk: atRisk > 0 ? (riskTouched || trade?.risk === undefined ? atRisk : trade.risk) : undefined,
        riskPct: riskMode === "pct" && riskPctValue > 0 ? riskPctValue : undefined,
        result: resultTouched ? result : undefined,
        feelings: feelings.length ? feelings : undefined,
        note: note.trim() || undefined,
        screenshots: shots.before || shots.after || shots.note ? shots : undefined,
      }
    : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!payload) return;
    actions.saveTrade({ ...payload, id: trade?.id });
    toast(trade ? `${payload.symbol} trade updated.` : `${payload.symbol} trade saved.`);
    onDone(keepOpen.current);
    keepOpen.current = false;
  };

  const attach = async (slot: keyof Shots, file: File | undefined) => {
    if (!file) return;
    if (shotsRoom(workspace.trades) < 1) {
      notice.show("Storage is nearly full. Remove an older screenshot before adding another.");
      return;
    }
    const data = await readImage(file);
    if (!data) {
      notice.show("That file could not be read as a picture.");
      return;
    }
    setShots((s) => ({ ...s, [slot]: data }));
  };

  const onPaste = (e: ClipboardEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea")) return;
    const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    void attach(shots.before ? "after" : "before", file);
  };

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const marks = [
    n.stop !== null && { label: "Stop", value: n.stop, color: "var(--loss)" },
    n.entry !== null && { label: "Entry", value: n.entry, color: "var(--fg)" },
    n.exit !== null && { label: "Exit", value: n.exit, color: net !== null && net >= 0 ? "var(--profit)" : "var(--loss)" },
    n.target !== null && { label: "Target", value: n.target, color: "var(--accent)" },
  ].filter((m): m is { label: string; value: number; color: string } => !!m);

  const buttons = [
    <Button key="save" type="submit" variant="primary" className="w-full" onClick={() => (keepOpen.current = false)}>
      Save trade
    </Button>,
    <Button key="again" type="submit" className="w-full" onClick={() => (keepOpen.current = true)}>
      Save and add another
    </Button>,
  ];

  return (
    <form onSubmit={submit} noValidate onPaste={onPaste} className="@container/trade grid gap-3">
      <div className="grid gap-3 @min-[62rem]/trade:grid-cols-[minmax(0,1fr)_20.5rem]">
        <div className="grid min-w-0 content-start gap-3">
          <Section title="Trade">
            <div className="grid gap-3 @min-[30rem]/trade:grid-cols-2 @min-[48rem]/trade:grid-cols-3">
              <Field
                label="Account"
                error={show("account")}
                hint={
                  account && isFinished(account)
                    ? `This account is marked ${statusLabel(account).toLowerCase()}, so it stays out of the dashboard until you pick it.`
                    : undefined
                }
              >
                {(p) => (
                  <select
                    {...p}
                    className="field"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {accountOption(a)}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <InstrumentPicker
                symbol={symbol}
                onSymbol={applySymbol}
                custom={customInstruments}
                onCustom={(instruments) => actions.setPrefs({ instruments })}
                error={show("symbol")}
              />
              <div className="@min-[30rem]/trade:col-span-2 @min-[48rem]/trade:col-span-1">
                <p className="mb-1 text-[13px] font-medium text-fg-2">Side</p>
                <Segmented
                  label="Side"
                  value={side}
                  onChange={setSide}
                  stretch
                  options={[
                    { value: "long", label: <><ArrowUpRight size={14} aria-hidden /> Long</> },
                    { value: "short", label: <><ArrowDownRight size={14} aria-hidden /> Short</> },
                  ]}
                />
              </div>
              <Field label="Opened" error={show("opened")}>
                {(p) => (
                  <input
                    {...p}
                    type="datetime-local"
                    className="field"
                    value={openedAt}
                    onChange={(e) => {
                      const next = e.target.value;
                      setOpenedAt(next);
                      if (next && closedAt && closedAt < next) setClosedAt(next);
                    }}
                  />
                )}
              </Field>
              <Field label="Closed" error={show("closed")}>
                {(p) => (
                  <input
                    {...p}
                    type="datetime-local"
                    className="field"
                    value={closedAt}
                    onChange={(e) => setClosedAt(e.target.value)}
                  />
                )}
              </Field>
              <div>
                <p className="mb-1 text-[13px] font-medium text-fg-2">Session</p>
                <div className="flex h-9 rounded-lg border border-line-strong bg-sunken p-[2px]" role="group" aria-label="Session">
                  {SESSIONS.map((s) => {
                    const active = sessionOf(openedAt) === s.label;
                    return (
                      <span
                        key={s.label}
                        aria-hidden
                        className={cn(
                          "inline-flex flex-1 items-center justify-center rounded-md px-2 text-[13px] whitespace-nowrap",
                          active ? "bg-raised font-medium text-fg" : "text-fg-3",
                        )}
                      >
                        {s.label}
                      </span>
                    );
                  })}
                </div>
                <p className="mt-1 text-[12px] text-fg-3">Set from the opening time</p>
              </div>
            </div>
          </Section>

          <Section
            title="Prices and size"
            action={<span className="text-[12px] text-fg-3">Sizes are yours; risk can be a % or a sum</span>}
          >
            <div className="grid gap-3 @min-[30rem]/trade:grid-cols-2 @min-[48rem]/trade:grid-cols-4">
              <TextField label="Entry price" value={entry} onChange={setEntry} error={show("entry")} />
              <TextField
                label="Exit price"
                value={exit}
                onChange={setExit}
                error={show("exit")}
                placeholder="Optional"
              />
              <TextField label="Stop loss" value={stop} onChange={setStop} error={show("stop")} />
              <TextField label="Take profit" value={target} onChange={setTarget} error={show("target")} />
              <Field
                label="Risk"
                error={show("risk")}
                hint={
                  account
                    ? riskMode === "pct"
                      ? `= ${money(atRisk, account.currency)} of your ${money(balance, account.currency)} balance`
                      : shareOfBalance === null
                        ? "What you risked on it"
                        : `= ${plainNumber(shareOfBalance)}% of your ${money(balance, account.currency)} balance`
                    : "Choose an account first"
                }
              >
                {(p) => (
                  <div className="relative">
                    <input
                      {...p}
                      className="field pr-[4.5rem]"
                      inputMode="decimal"
                      value={riskText}
                      onChange={(e) => setRiskText(e.target.value)}
                      autoComplete="off"
                    />
                    <div
                      role="group"
                      aria-label="Risk in"
                      className="absolute inset-y-0 right-1.5 my-auto flex h-6 items-center gap-0.5 rounded-md border border-line bg-raised p-[2px]"
                    >
                      {(
                        [
                          ["pct", "%"],
                          ["amount", currencySymbol(account?.currency ?? "USD")],
                        ] as const
                      ).map(([mode, glyph]) => (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={riskMode === mode}
                          title={mode === "pct" ? "Share of the balance" : "Amount of money"}
                          onClick={() => setRiskMode(mode)}
                          className={cn(
                            "flex h-5 min-w-[1.5rem] items-center justify-center rounded px-1 text-[11.5px] font-semibold transition-colors",
                            riskMode === mode
                              ? "bg-sunken text-fg shadow-[inset_0_0_0_1px_var(--line-strong)]"
                              : "text-fg-3 hover:text-fg",
                          )}
                        >
                          {glyph}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </Field>
              <TextField
                label="Position size"
                suffix={unitLabel}
                value={quantity}
                onChange={setQuantity}
                hint="As you entered it"
                error={show("size")}
              />
              <TextField label="Fees" suffix={account?.currency ?? "USD"} value={fees} onChange={setFees} hint="Commission and swap" />
            </div>
          </Section>

          <Section title="Review">
            <div className="grid gap-4 @min-[30rem]/trade:grid-cols-[minmax(0,1fr)_auto] @min-[30rem]/trade:items-start">
              <Field label="Setup">
                {(p) => (
                  <>
                    <input
                      {...p}
                      className="field"
                      list="known-setups"
                      value={setup}
                      onChange={(e) => setSetup(e.target.value)}
                      placeholder="Choose or type a setup"
                      autoComplete="off"
                    />
                    <datalist id="known-setups">
                      {setups.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                  </>
                )}
              </Field>
              <div>
                <p className="mb-1 text-[13px] font-medium text-fg-2">Followed the plan</p>
                <Switch checked={followedPlan} onChange={setFollowedPlan} label={followedPlan ? "Yes" : "No"} />
              </div>
            </div>

            <fieldset className="mt-4">
              <legend className="mb-1.5 text-[13px] font-medium text-fg-2">Execution mistakes</legend>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <TogglePill key={tag} on={mistakes.includes(tag)} onClick={() => setMistakes(toggle(mistakes, tag))}>
                    {tag}
                  </TogglePill>
                ))}
                <span className="flex h-7 gap-1.5">
                  <input
                    aria-label="Add your own mistake"
                    placeholder="Add your own"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      const tag = custom.trim();
                      if (tag && !mistakes.includes(tag)) setMistakes([...mistakes, tag]);
                      setCustom("");
                    }}
                    className="h-7 w-36 rounded-md border border-line-strong bg-sunken px-2 text-[13px] placeholder:text-fg-3"
                  />
                  <button
                    type="button"
                    aria-label="Add mistake"
                    onClick={() => {
                      const tag = custom.trim();
                      if (tag && !mistakes.includes(tag)) setMistakes([...mistakes, tag]);
                      setCustom("");
                    }}
                    className="grid size-7 place-items-center rounded-md border border-line-strong text-fg-2 hover:bg-raised"
                  >
                    <Plus size={14} aria-hidden />
                  </button>
                </span>
              </div>
            </fieldset>

            <fieldset className="mt-4">
              <legend className="mb-1.5 text-[13px] font-medium text-fg-2">How you felt</legend>
              <div className="flex flex-wrap gap-1.5">
                {FEELINGS.map((f) => (
                  <TogglePill key={f} on={feelings.includes(f)} onClick={() => setFeelings(toggle(feelings, f))}>
                    {f}
                  </TogglePill>
                ))}
              </div>
            </fieldset>

            <Field label="Notes" className="mt-4">
              {(p) => (
                <textarea
                  {...p}
                  className="field min-h-24"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Why you took it, how you managed it, what you'd do again"
                />
              )}
            </Field>
          </Section>

          <Section title="Screenshots">
            <div className="grid gap-3 @min-[34rem]/trade:grid-cols-2">
              <ShotZone
                label="Add chart before entry"
                value={shots.before}
                onPick={(f) => void attach("before", f)}
                onClear={() => setShots((s) => ({ ...s, before: undefined }))}
              />
              <ShotZone
                label="Add chart after exit"
                value={shots.after}
                onPick={(f) => void attach("after", f)}
                onClear={() => setShots((s) => ({ ...s, after: undefined }))}
              />
              <ShotZone
                label="Add written note"
                value={shots.note}
                onPick={(f) => void attach("note", f)}
                onClear={() => setShots((s) => ({ ...s, note: undefined }))}
              />
            </div>
            {notice.text && (
              <p role="status" className="mt-2 text-[13px] text-fg-2">
                {notice.text}
              </p>
            )}
            {Object.values(shots).some(Boolean) && (
              <p className="mt-2 text-[12px] text-fg-3">
                {plainNumber(
                  Number(
                    ((bytesOf(shots.before ?? "") + bytesOf(shots.after ?? "") + bytesOf(shots.note ?? "")) / 1024).toFixed(1),
                  ),
                )} KB stored in this
                browser.
              </p>
            )}
          </Section>
        </div>

        <aside className="card flex flex-col gap-4 self-start px-4 pt-3.5 pb-4 @min-[62rem]/trade:sticky @min-[62rem]/trade:top-0">
          <h3 className="text-[14px] font-semibold">Result</h3>
          <div className="flex items-baseline justify-between gap-3">
            <p className="num-hero text-[1.375rem]">
              {net === null ? "—" : money(net, account?.currency ?? "USD", { signed: true })}
            </p>
            <p className={cn("num-hero text-[1.375rem]", r === null && "text-fg-3")}>
              {r === null ? "— R" : rMultiple(r)}
            </p>
          </div>

          <PriceLadder marks={marks} />

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              [
                "Amount at risk",
                atRisk > 0
                  ? money(atRisk, account?.currency ?? "USD") +
                    (riskMode === "pct" ? ` (${plainNumber(riskPctValue)}%)` : "")
                  : "—",
              ],
              ["Planned R:R", plannedRR ? `1 : ${plannedRR.toFixed(2)}` : "—"],
              ["Stop distance", stopDistance ? plainNumber(stopDistance) : "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[12px] text-fg-3">{label}</dt>
                <dd className="num text-[14px] font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-3 border-t border-line pt-3.5">
            <div>
              <div className="mb-1.5">
                <p className="text-[12px] text-fg-3">Result</p>
              </div>
              <Segmented
                label="Result"
                value={shownResult}
                onChange={applyResult}
                stretch
                options={[
                  { value: "win", label: "Win" },
                  { value: "loss", label: "Loss" },
                  { value: "even", label: "Breakeven" },
                ]}
              />
              {shownResult === "even" && (
                <div className="mt-1.5">
                  <Segmented
                    label="Breakeven sign"
                    value={beSign}
                    onChange={applyBeSign}
                    stretch
                    options={[
                      { value: "-", label: "−" },
                      { value: "+", label: "+" },
                      { value: "0", label: "0" },
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Net P&amp;L"
                error={show("net")}
                hint={netText.trim() ? "Entered by you" : "Type what the trade made or lost"}
              >
                {(p) => (
                  <input
                    {...p}
                    className="field"
                    inputMode="decimal"
                    value={netText}
                    placeholder={account ? `in ${account.currency}` : "your result"}
                    onChange={(e) => setNetText(e.target.value)}
                    autoComplete="off"
                  />
                )}
              </Field>
              <div>
                <p className="mb-1 text-[13px] font-medium text-fg-2">R-multiple</p>
                <p className="num flex h-9 items-baseline justify-between gap-1 rounded-lg border border-line-strong bg-sunken px-3 text-[15px] font-medium">
                  {r === null ? "—" : rMultiple(r)}
                  <span className="text-[13px] font-normal text-fg-3">R</span>
                </p>
                <p className="mt-1 text-[12px] text-fg-3">
                  {r === null ? "Needs the amount at risk" : "From the P&L and the risk"}
                </p>
              </div>
            </div>
          </div>

          <div className="hidden grid-cols-1 gap-2 @min-[62rem]/trade:grid">{buttons}</div>
          {tried && !valid && (
            <p role="alert" className="text-[13px] text-fg-2">
              Check the marked fields.
            </p>
          )}
        </aside>
      </div>

      <div className="sticky bottom-0 -mx-5 -mb-4 mt-1 grid grid-cols-2 gap-2 border-t border-line bg-card px-5 py-3 @min-[52rem]:-mx-6 @min-[52rem]:-mb-6 @min-[52rem]:px-6 @min-[62rem]/trade:hidden">
        {buttons}
      </div>
    </form>
  );
}
