import { ChevronDown, Check, ListChecks, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { allInstruments, baseNameFor, instrumentFor, INSTRUMENTS, pipValue } from "../../lib/instruments";
import { money, plainNumber } from "../../lib/format";
import { actions } from "../../lib/store";
import { DEFAULT_CHECKLIST, type ChecklistItem } from "../../lib/types";
import { useView } from "../../lib/view";
import { cn } from "../../utils/cn";
import { Button, ConfirmButton, Field, IconButton, Panel } from "../ui";

const read = (v: string) => {
  const n = Number(v.replace(/\s/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const num = (v: number | null, d = 2) => (v === null || !Number.isFinite(v) ? "—" : v.toFixed(d));
const round2 = (v: number) => Math.round(v * 100) / 100;

function Num({
  label,
  hint,
  value,
  onChange,
  suffix,
  placeholder,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  placeholder?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(p) => (
        <div className="relative">
          <input
            {...p}
            className={cn("field", suffix && "pr-12")}
            inputMode="decimal"
            value={value}
            placeholder={placeholder}
            autoComplete="off"
            onChange={(e) => onChange(e.target.value)}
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

function Readout({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-card bg-sunken px-4 py-5 text-center">
      <p className="text-[12px] tracking-wide text-fg-3 uppercase">{label}</p>
      <p className="num-hero mt-2 text-[2rem]">
        {value}
        {unit && <span className="num ml-1.5 text-[14px] font-normal text-fg-2">{unit}</span>}
      </p>
    </div>
  );
}

function StatRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid gap-2 text-[13px]">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line pb-1.5 last:border-0">
          <dt className="text-fg-2">{label}</dt>
          <dd className="num font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const EXAMPLES: [number, number][] = [
  [1_000, 20],
  [5_000, 30],
  [10_000, 30],
  [25_000, 50],
];

/* --------------------------------------------------------------- lot size */

export function LotSizeTool() {
  const { currency } = useView();
  const [symbol, setSymbol] = useState("XAUUSD");
  const [size, setSize] = useState("");
  const [risk, setRisk] = useState("1");
  const [pips, setPips] = useState("");

  const instrument = instrumentFor(symbol) ?? INSTRUMENTS[0];
  const pip = pipValue(symbol);
  const account = read(size);
  const riskPct = read(risk) ?? 0;
  const stop = read(pips);
  const dollarRisk = account !== null ? (account * riskPct) / 100 : null;
  const distance = stop !== null && stop > 0 ? stop * instrument.pip : null;
  const raw = dollarRisk !== null && distance ? dollarRisk / (distance * instrument.pointValue) : null;
  // Lots are taken in whole hundredths, which is what the risk then really is.
  const lots = raw !== null && raw > 0 ? Math.max(0.01, round2(raw)) : null;
  const actual = lots && distance ? round2(lots * distance * instrument.pointValue) : null;
  // pipValue already carries the lot's value per price step.
  const perPip = pip;

  const clear = () => {
    setSize("");
    setRisk("1");
    setPips("");
  };

  return (
    <Panel
      title="Lot size"
      info={undefined}
      actions={
        <span className="num truncate rounded-md bg-accent-soft px-2 py-1 text-[12px] font-medium text-accent-text">
          1 pip = {perPip === null ? "—" : money(perPip, currency)} per lot
        </span>
      }
    >
      <div className="grid gap-3 px-4 pb-4">
        <Field label="Instrument">
          {(p) => (
            <select {...p} className="field" value={symbol} onChange={(e) => setSymbol(e.target.value)}>
              {allInstruments().map((i) => (
                <option key={i.symbol} value={i.symbol}>
                  {i.symbol} — {i.name === "Custom" ? "your instrument" : i.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="grid gap-3 @min-[26rem]/main:grid-cols-3">
          <Num label="Account size" suffix="$" placeholder="e.g. 10000" value={size} onChange={setSize} />
          <Num label="Risk per trade" suffix="%" placeholder="1" value={risk} onChange={setRisk} />
          <Num label="Stop loss" suffix="pips" placeholder="e.g. 30" value={pips} onChange={setPips} />
        </div>

        <Readout label="Lot size" value={num(lots)} unit={lots ? instrument.unit : undefined} />

        <StatRows
          rows={[
            ["Dollar risk", dollarRisk === null ? "—" : money(dollarRisk, currency)],
            [`$ per pip (${instrument.unit.replace(/s$/, "")})`, perPip === null ? "—" : money(perPip, currency)],
            [`Units (${baseNameFor(symbol)})`, lots ? plainNumber(round2(lots * instrument.lotSize)) : "—"],
            ["Actual $ risk", actual === null ? "—" : money(actual, currency)],
            ["% of account at risk", account && actual ? `${((actual / account) * 100).toFixed(2)}%` : "—"],
          ]}
        />

        <div className="border-t border-line pt-3">
          <p className="mb-1.5 text-[13px] text-fg-3">Quick examples ({plainNumber(riskPct)}% risk)</p>
          <ul className="grid gap-1.5">
            {EXAMPLES.map(([amount, sl]) => {
              const per = (amount * riskPct) / 100 / ((sl * instrument.pip) * instrument.pointValue);
              return (
                <li
                  key={amount}
                  className="num flex items-center justify-between gap-3 rounded-lg bg-sunken px-3 py-2 text-[13px]"
                >
                  <span className="text-fg-2">
                    {money(amount, currency, { decimals: 0 })} · {sl} pips SL
                  </span>
                  <span className="font-semibold">
                    {per > 0 ? round2(per).toFixed(2) : "—"} {instrument.unit}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <Button variant="ghost" className="justify-self-center" onClick={clear}>
          <X size={14} aria-hidden />
          Clear
        </Button>
      </div>
    </Panel>
  );
}

/* ---------------------------------------------------------- pnl percentage */

const REFERENCE = [1, 2, 5, 10, 20];

export function PnlPercentTool() {
  const { currency, fmt } = useView();
  const [capital, setCapital] = useState("");
  const [pnl, setPnl] = useState("");
  const start = read(capital);
  const change = read(pnl);
  const share = start && change !== null ? change / start : null;

  return (
    <Panel title="P&L percentage">
      <div className="grid gap-3 px-4 pb-4">
        <div className="grid gap-3 @min-[26rem]/main:grid-cols-2">
          <Num label="Starting capital" suffix="$" placeholder="e.g. 10000" value={capital} onChange={setCapital} />
          <Num
            label="P&L"
            hint="use negative for loss"
            placeholder="e.g. 350 or -200"
            value={pnl}
            onChange={setPnl}
          />
        </div>

        <Readout label="Return" value={share === null ? "—" : `${share >= 0 ? "" : "−"}${(Math.abs(share) * 100).toFixed(2)}%`} />

        <div className="grid grid-cols-2 gap-3">
          {[
            ["Starting balance", start === null ? "—" : money(start, currency)],
            ["P&L amount", change === null ? "—" : fmt.full(change)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-card bg-sunken px-3 py-3 text-center">
              <p className="text-[11px] tracking-wide text-fg-3 uppercase">{label}</p>
              <p className="num mt-1 text-[16px] font-semibold">{value}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-line pt-3">
          <p className="mb-1.5 text-[13px] text-fg-3">Quick reference — what X% of your capital looks like</p>
          <ul className="grid grid-cols-5 gap-1.5">
            {REFERENCE.map((p) => (
              <li key={p} className="rounded-lg bg-sunken px-1.5 py-2 text-center">
                <span className="block text-[12px] text-fg-3">{p}%</span>
                <span className="num block text-[13px] font-medium">
                  {start ? money((start * p) / 100, currency, { decimals: 0 }) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <Button
          variant="ghost"
          className="justify-self-center"
          onClick={() => {
            setCapital("");
            setPnl("");
          }}
        >
          <X size={14} aria-hidden />
          Clear
        </Button>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------- checklist */

type Answer = "yes" | "no";

function ChecklistRow({
  item,
  index,
  total,
  answer,
  editing,
  onAnswer,
  onEdit,
  onMove,
  onRemove,
}: {
  item: ChecklistItem;
  index: number;
  total: number;
  answer?: Answer;
  editing: boolean;
  onAnswer: (a: Answer) => void;
  onEdit: (patch: Partial<ChecklistItem>) => void;
  onMove: (step: number) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-start gap-3 border-t border-line px-4 py-3">
      <span className="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-sunken text-[12px] font-medium text-fg-2">
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">
        {editing ? (
          <span className="grid gap-2">
            <input
              aria-label={`Criterion ${index + 1}`}
              className="field"
              value={item.text}
              onChange={(e) => onEdit({ text: e.target.value })}
            />
            <input
              aria-label={`Note for criterion ${index + 1}`}
              className="field"
              placeholder="Note (optional)"
              value={item.note ?? ""}
              onChange={(e) => onEdit({ note: e.target.value })}
            />
          </span>
        ) : (
          <>
            <span className="block font-medium">{item.text}</span>
            {item.note && <span className="mt-0.5 block text-[13px] text-fg-2">{item.note}</span>}
          </>
        )}
      </span>

      {editing ? (
        <span className="flex shrink-0 gap-1">
          <IconButton label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronDown className="rotate-180" size={15} aria-hidden />
          </IconButton>
          <IconButton label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
            <ChevronDown size={15} aria-hidden />
          </IconButton>
          <IconButton label={`Remove ${item.text}`} onClick={onRemove}>
            <Trash2 size={15} aria-hidden />
          </IconButton>
        </span>
      ) : (
        <span className="flex shrink-0 gap-1.5">
          {(["yes", "no"] as Answer[]).map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={answer === a}
              onClick={() => onAnswer(a)}
              className={cn(
                "h-8 rounded-lg border px-3 text-[13px] font-medium capitalize transition-colors pointer-coarse:h-9",
                answer === a
                  ? "border-accent bg-accent-soft text-fg"
                  : "border-line-strong text-fg-2 hover:bg-raised hover:text-fg",
              )}
            >
              {a}
            </button>
          ))}
        </span>
      )}
    </li>
  );
}

export function ChecklistTool() {
  const { workspace } = useView();
  const items = workspace.checklist?.length ? workspace.checklist : DEFAULT_CHECKLIST;
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const answered = items.filter((i) => answers[i.id]).length;
  const done = items.length > 0 && answered === items.length;
  const status = answered === 0 ? "Waiting for checks" : done ? "All checks passed" : "Checks in progress";

  const save = (next: ChecklistItem[]) => actions.saveChecklist(next);
  const patch = (id: string, change: Partial<ChecklistItem>) =>
    save(items.map((i) => (i.id === id ? { ...i, ...change } : i)));
  const move = (index: number, step: number) => {
    const next = [...items];
    const target = index + step;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    save(next);
  };

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    save([...items, { id: `c${Date.now().toString(36)}`, text }]);
    setDraft("");
  };

  return (
    <Panel
      title="Pre-trade check"
      actions={
        <div className="no-print flex gap-1.5">
          {editing && (
            <ConfirmButton
              label="Reset to default"
              sure="Restore the original three"
              variant="ghost"
              onConfirm={() => {
                actions.resetChecklist();
                setAnswers({});
              }}
            />
          )}
          <Button variant={editing ? "primary" : "ghost"} onClick={() => setEditing(!editing)}>
            {editing ? <Check size={15} aria-hidden /> : <Pencil size={14} aria-hidden />}
            {editing ? "Done editing" : "Edit checklist"}
          </Button>
        </div>
      }
    >
      <div className="grid gap-3 px-4 pb-4">
        <div className="flex items-center gap-3 rounded-card border border-line px-3.5 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-fg-2">
            <ListChecks size={16} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{status}</span>
            <span className="block text-[13px] text-fg-2">
              {done
                ? "Every criterion answered. Nothing is pre-selected."
                : `Select YES or NO for each criterion. ${items.length - answered} remaining.`}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="num block text-[13px] text-fg-3">
              {answered}/{items.length} answered
            </span>
            <span className="mt-1 block h-1 w-20 overflow-hidden rounded-full bg-track">
              <span
                className="morph block h-full rounded-full bg-accent"
                style={{ width: `${items.length ? (answered / items.length) * 100 : 0}%` }}
              />
            </span>
          </span>
        </div>

        <ul>
          {items.map((item, i) => (
            <ChecklistRow
              key={item.id}
              item={item}
              index={i}
              total={items.length}
              answer={answers[item.id]}
              editing={editing}
              onAnswer={(a) => setAnswers((prev) => ({ ...prev, [item.id]: prev[item.id] === a ? undefined : a }) as Record<string, Answer>)}
              onEdit={(change) => patch(item.id, change)}
              onMove={(step) => move(i, step)}
              onRemove={() => save(items.filter((x) => x.id !== item.id))}
            />
          ))}
        </ul>

        {editing && (
          <form
            className="flex gap-2 border-t border-line pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <input
              aria-label="New criterion"
              className="field"
              placeholder="Add criterion"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button type="submit" disabled={!draft.trim()}>
              <Plus size={15} aria-hidden />
              Add
            </Button>
          </form>
        )}
      </div>
    </Panel>
  );
}
