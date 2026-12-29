import { isDayKey } from "./dates";
import type { Account, LocalTime, Trade } from "./types";

/** Splits CSV text into rows, handling quoted fields, doubled quotes and any line ending. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  const delimiter = (src.split(/\r?\n/, 1)[0].match(/;/g)?.length ?? 0) > 2 ? ";" : ",";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows.filter((r) => r.some((f) => f.trim()));
}

const HEADERS: Record<string, string[]> = {
  symbol: ["symbol", "ticker", "instrument", "contract"],
  side: ["side", "direction", "type"],
  setup: ["setup", "strategy", "playbook"],
  openedAt: ["opened", "opened at", "open time", "entry time", "entry date"],
  closedAt: ["closed", "closed at", "close time", "exit time", "exit date"],
  entry: ["entry", "entry price", "open price"],
  exit: ["exit", "exit price", "close price"],
  stop: ["stop", "stop price", "stop loss", "initial stop"],
  takeProfit: ["target", "take profit", "takeprofit", "tp", "limit"],
  quantity: ["size", "quantity", "qty", "contracts", "shares"],
  pointValue: ["point value", "multiplier"],
  fees: ["fees", "fee", "commission", "commissions"],
  risk: ["risk", "risk amount", "amount at risk", "risk $"],
  net: ["net", "net p&l", "net pnl", "p&l", "pnl", "profit"],
  followedPlan: ["followed plan", "plan", "planned"],
  mistakes: ["mistakes", "mistake", "tags"],
  note: ["note", "notes", "comment"],
};
const REQUIRED = ["symbol", "side", "openedAt", "closedAt", "entry", "exit", "quantity"];

const TEMPLATE_HEADER =
  "symbol,side,setup,opened,closed,entry,exit,stop,size,point value,fees,followed plan,mistakes,note,risk,p&l";

function readTime(raw: string): LocalTime | null {
  const m = raw.trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}):(\d{2})/);
  if (!m || !isDayKey(m[1]) || Number(m[2]) > 23 || Number(m[3]) > 59) return null;
  return `${m[1]}T${m[2].padStart(2, "0")}:${m[3]}`;
}

function readNumber(raw: string): number | null {
  const cleaned = raw.replace(/[\s$€£¥]/g, "").replace(/,(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function readSide(raw: string): Trade["side"] | null {
  const v = raw.trim().toLowerCase();
  if (["long", "buy", "b", "l"].includes(v)) return "long";
  if (["short", "sell", "s"].includes(v)) return "short";
  return null;
}

const fingerprint = (t: Omit<Trade, "id">) =>
  [t.accountId, t.symbol, t.side, t.openedAt, t.closedAt, t.entry, t.exit, t.quantity].join("|");

export interface ImportResult {
  trades: Omit<Trade, "id">[];
  duplicates: number;
  problems: { row: number; reason: string }[];
  /** Set when the file cannot be read at all. */
  fatal?: string;
}

export function readTrades(text: string, account: Account, existing: Trade[]): ImportResult {
  const result: ImportResult = { trades: [], duplicates: 0, problems: [] };
  const [header, ...rows] = parseCsv(text);
  if (!header) return { ...result, fatal: "This file is empty." };

  const names = header.map((h) => h.trim().toLowerCase());
  const column: Record<string, number> = {};
  for (const [field, aliases] of Object.entries(HEADERS))
    column[field] = names.findIndex((n) => aliases.includes(n));
  const missing = REQUIRED.filter((f) => column[f] < 0).map((f) => HEADERS[f][0]);
  if (missing.length)
    return {
      ...result,
      fatal: `Missing ${missing.length === 1 ? "column" : "columns"}: ${missing.join(", ")}. The template has the names to use.`,
    };

  const seen = new Set(existing.map(fingerprint));
  rows.forEach((cells, i) => {
    const row = i + 2;
    const cell = (field: string) => (column[field] < 0 ? "" : (cells[column[field]] ?? "").trim());
    const fail = (reason: string) => result.problems.push({ row, reason });

    const symbol = cell("symbol").toUpperCase();
    const side = readSide(cell("side"));
    const openedAt = readTime(cell("openedAt"));
    const closedAt = readTime(cell("closedAt"));
    const entry = readNumber(cell("entry"));
    const exit = readNumber(cell("exit"));
    const quantity = readNumber(cell("quantity"));
    if (!symbol) return fail("No symbol");
    if (!side) return fail("Side should be long or short");
    if (!openedAt || !closedAt) return fail("Dates should look like 2026-03-14 09:45");
    if (closedAt < openedAt) return fail("Closed before it opened");
    if (entry === null || exit === null) return fail("Entry or exit price is not a number");
    if (!quantity || quantity <= 0) return fail("Size should be above zero");

    const plan = cell("followedPlan").toLowerCase();
    const trade: Omit<Trade, "id"> = {
      accountId: account.id,
      symbol,
      side,
      setup: cell("setup") || "No setup",
      openedAt,
      closedAt,
      quantity,
      pointValue: readNumber(cell("pointValue")) || 1,
      entry,
      exit,
      stop: readNumber(cell("stop")),
      takeProfit: readNumber(cell("takeProfit") ?? "") ?? undefined,
      fees: Math.abs(readNumber(cell("fees")) ?? 0),
      risk: Math.abs(readNumber(cell("risk")) ?? 0) || undefined,
      net: readNumber(cell("net")) ?? undefined,
      followedPlan: !["no", "n", "false", "0"].includes(plan),
      mistakes: cell("mistakes").split(/[;|]/).map((m) => m.trim()).filter(Boolean),
      note: cell("note") || undefined,
    };
    const print = fingerprint(trade);
    if (seen.has(print)) {
      result.duplicates++;
      return;
    }
    seen.add(print);
    result.trades.push(trade);
  });
  return result;
}

const quote = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function writeTrades(trades: Trade[]): string {
  const rows = trades.map((t) =>
    [
      t.symbol,
      t.side,
      t.setup,
      t.openedAt.replace("T", " "),
      t.closedAt?.replace("T", " ") ?? "",
      t.entry,
      t.exit ?? "",
      t.stop ?? "",
      t.quantity,
      t.pointValue,
      t.fees,
      t.followedPlan ? "yes" : "no",
      t.mistakes.join("; "),
      t.note ?? "",
      t.risk ?? "",
      t.net ?? "",
    ]
      .map(quote)
      .join(","),
  );
  return [TEMPLATE_HEADER, ...rows].join("\n");
}

export const TEMPLATE_CSV = [
  TEMPLATE_HEADER,
  "NQ,long,Opening range,2026-03-02 09:41,2026-03-02 10:18,24180.25,24216.50,24162.25,1,20,4.10,yes,,",
  "AAPL,short,Failed break,2026-03-02 11:05,2026-03-03 14:30,262.40,259.15,264.10,150,1,2.50,yes,Late exit,Held overnight",
].join("\n");

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
