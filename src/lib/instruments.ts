/** Known instruments, so picking one sets the contract size for you. */
export interface Instrument {
  symbol: string;
  /** Money made or lost on a 1.00 move, for one unit of position size. */
  pointValue: number;
  name: string;
  /** What a position size is counted in for this instrument. */
  unit: "lots" | "contracts" | "shares" | "units";
  /** Base units in one lot: 100,000 for a standard FX lot, 100 oz for gold. */
  lotSize: number;
  /** Smallest usual price step, used for stop loss in pips. */
  pip: number;
}

const FX = { unit: "lots", lotSize: 100_000, pip: 0.0001 } as const;
const FUT = { unit: "contracts", lotSize: 1, pip: 0.25 } as const;
const SHARE = { unit: "shares", lotSize: 1, pip: 0.01 } as const;

export const INSTRUMENTS: Instrument[] = [
  { symbol: "XAUUSD", pointValue: 100, name: "Gold", unit: "lots", lotSize: 100, pip: 0.1 },
  { symbol: "XAGUSD", pointValue: 5_000, name: "Silver", unit: "lots", lotSize: 5_000, pip: 0.005 },
  { symbol: "EURUSD", pointValue: 100_000, name: "Euro vs dollar", ...FX },
  { symbol: "GBPUSD", pointValue: 100_000, name: "Pound vs dollar", ...FX },
  { symbol: "AUDUSD", pointValue: 100_000, name: "Aussie vs dollar", ...FX },
  { symbol: "NZDUSD", pointValue: 100_000, name: "Kiwi vs dollar", ...FX },
  { symbol: "USDCAD", pointValue: 100_000, name: "Dollar vs CAD", ...FX },
  { symbol: "NQ", pointValue: 20, name: "Nasdaq 100 futures", ...FUT },
  { symbol: "ES", pointValue: 50, name: "S&P 500 futures", ...FUT },
  { symbol: "RTY", ...FUT, pointValue: 50, name: "Russell 2000 futures", pip: 0.1 },
  { symbol: "YM", ...FUT, pointValue: 5, name: "Dow futures", pip: 1 },
  { symbol: "GC", ...FUT, pointValue: 100, name: "Gold futures", pip: 0.1 },
  { symbol: "SI", ...FUT, pointValue: 5_000, name: "Silver futures", pip: 0.005 },
  { symbol: "CL", ...FUT, pointValue: 1_000, name: "Crude oil futures", pip: 0.01 },
  { symbol: "FDXM", ...FUT, pointValue: 5, name: "DAX futures", pip: 0.5 },
  { symbol: "FESX", ...FUT, pointValue: 10, name: "Euro Stoxx futures", pip: 1 },
  { symbol: "FGBL", ...FUT, pointValue: 1_000, name: "Bund futures", pip: 0.01 },
  { symbol: "BTCUSD", pointValue: 1, name: "Bitcoin", unit: "units", lotSize: 1, pip: 0.1 },
  { symbol: "ETHUSD", pointValue: 1, name: "Ethereum", unit: "units", lotSize: 1, pip: 0.01 },
  { symbol: "AAPL", pointValue: 1, name: "Apple", ...SHARE },
  { symbol: "NVDA", pointValue: 1, name: "Nvidia", ...SHARE },
  { symbol: "TSLA", pointValue: 1, name: "Tesla", ...SHARE },
  { symbol: "META", pointValue: 1, name: "Meta", ...SHARE },
  { symbol: "AMD", pointValue: 1, name: "AMD", ...SHARE },
  { symbol: "MSFT", pointValue: 1, name: "Microsoft", ...SHARE },
  { symbol: "AMZN", pointValue: 1, name: "Amazon", ...SHARE },
  { symbol: "GOOGL", pointValue: 1, name: "Alphabet", ...SHARE },
];

/* ------------------------------------------------------------- the short list */

/**
 * The majors: the instruments most traders reach for, listed first when the
 * field is opened. Everything else is one "Others" click — or one search
 * keystroke — away, rather than filling the screen before a trade exists.
 */
export const MAJOR_SYMBOLS = ["XAUUSD", "EURUSD", "NQ", "ES", "BTCUSD"];

/** Everything else that ships with the journal, in the order it is listed. */
export const OTHER_SYMBOLS = INSTRUMENTS.map((i) => i.symbol).filter((s) => !MAJOR_SYMBOLS.includes(s));

/* ---------------------------------------------------------- custom instruments */

const UNIT_DEFAULTS: Record<Instrument["unit"], { lotSize: number; pip: number }> = {
  lots: { lotSize: 100_000, pip: 0.0001 },
  contracts: { lotSize: 1, pip: 0.25 },
  shares: { lotSize: 1, pip: 0.01 },
  units: { lotSize: 1, pip: 0.01 },
};

/** A saved custom instrument, widened into the shape the rest of the app reads. */
export function asInstrument(custom: { symbol: string; pointValue: number; unit: Instrument["unit"] }): Instrument {
  const base = UNIT_DEFAULTS[custom.unit] ?? UNIT_DEFAULTS.units;
  return {
    symbol: custom.symbol.trim().toUpperCase(),
    pointValue: custom.pointValue,
    name: "Custom",
    unit: custom.unit,
    lotSize: base.lotSize,
    pip: base.pip,
  };
}

/**
 * Custom instruments live in the trader's prefs, but lookups happen all over the
 * app (P&L maths, the pip badge, imports) without a store handy. So the store
 * keeps this registry in step and every lookup sees the same list.
 */
let registry: Instrument[] = [];

export function setCustomInstruments(list: { symbol: string; pointValue: number; unit: Instrument["unit"] }[]) {
  registry = list
    .filter((i) => i.symbol.trim() && Number.isFinite(i.pointValue) && i.pointValue > 0)
    .map(asInstrument);
}

export const customInstruments = (): Instrument[] => registry;

export const isCustom = (symbol: string): boolean =>
  registry.some((i) => i.symbol === symbol.trim().toUpperCase());

/** Everything pickable: built-ins first, then whatever the trader added. */
export const allInstruments = (): Instrument[] => [...INSTRUMENTS, ...registry];

export const instrumentFor = (symbol: string): Instrument | undefined => {
  const key = symbol.trim().toUpperCase();
  return INSTRUMENTS.find((i) => i.symbol === key) ?? registry.find((i) => i.symbol === key);
};

/** What a position size is counted in, for a symbol we do not know. */
export const unitFor = (symbol: string): Instrument["unit"] =>
  instrumentFor(symbol)?.unit ?? "units";

/** What one lot breaks down into: ounces for metals, shares for stocks. */
export const baseNameFor = (symbol: string): string => {
  const i = instrumentFor(symbol);
  if (!i) return "units";
  if (["XAUUSD", "XAGUSD", "GC", "SI"].includes(i.symbol)) return "oz";
  if (i.unit === "contracts") return "contracts";
  if (i.unit === "shares") return "shares";
  return "units";
};

/** The pip value shown on the tool's badge: price step times the lot value. */
export const pipValue = (symbol: string): number | null => {
  const i = instrumentFor(symbol);
  return i ? i.pip * i.pointValue : null;
};
