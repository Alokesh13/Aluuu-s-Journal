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
}

const FX = { unit: "lots", lotSize: 100_000 } as const;
const FUT = { unit: "contracts", lotSize: 1 } as const;
const SHARE = { unit: "shares", lotSize: 1 } as const;

export const INSTRUMENTS: Instrument[] = [
  { symbol: "XAUUSD", pointValue: 100, name: "Gold", unit: "lots", lotSize: 100 },
  { symbol: "XAGUSD", pointValue: 5_000, name: "Silver", unit: "lots", lotSize: 5_000 },
  { symbol: "EURUSD", pointValue: 100_000, name: "Euro vs dollar", ...FX },
  { symbol: "GBPUSD", pointValue: 100_000, name: "Pound vs dollar", ...FX },
  { symbol: "AUDUSD", pointValue: 100_000, name: "Aussie vs dollar", ...FX },
  { symbol: "NZDUSD", pointValue: 100_000, name: "Kiwi vs dollar", ...FX },
  { symbol: "USDCAD", pointValue: 100_000, name: "Dollar vs CAD", ...FX },
  { symbol: "NQ", pointValue: 20, name: "Nasdaq 100 futures", ...FUT },
  { symbol: "ES", pointValue: 50, name: "S&P 500 futures", ...FUT },
  { symbol: "RTY", pointValue: 50, name: "Russell 2000 futures", ...FUT },
  { symbol: "YM", pointValue: 5, name: "Dow futures", ...FUT },
  { symbol: "GC", pointValue: 100, name: "Gold futures", ...FUT },
  { symbol: "SI", pointValue: 5_000, name: "Silver futures", ...FUT },
  { symbol: "CL", pointValue: 1_000, name: "Crude oil futures", ...FUT },
  { symbol: "FDXM", pointValue: 5, name: "DAX futures", ...FUT },
  { symbol: "FESX", pointValue: 10, name: "Euro Stoxx futures", ...FUT },
  { symbol: "FGBL", pointValue: 1_000, name: "Bund futures", ...FUT },
  { symbol: "BTCUSD", pointValue: 1, name: "Bitcoin", unit: "units", lotSize: 1 },
  { symbol: "ETHUSD", pointValue: 1, name: "Ethereum", unit: "units", lotSize: 1 },
  { symbol: "AAPL", pointValue: 1, name: "Apple", ...SHARE },
  { symbol: "NVDA", pointValue: 1, name: "Nvidia", ...SHARE },
  { symbol: "TSLA", pointValue: 1, name: "Tesla", ...SHARE },
  { symbol: "META", pointValue: 1, name: "Meta", ...SHARE },
  { symbol: "AMD", pointValue: 1, name: "AMD", ...SHARE },
  { symbol: "MSFT", pointValue: 1, name: "Microsoft", ...SHARE },
  { symbol: "AMZN", pointValue: 1, name: "Amazon", ...SHARE },
  { symbol: "GOOGL", pointValue: 1, name: "Alphabet", ...SHARE },
];

export const instrumentFor = (symbol: string): Instrument | undefined =>
  INSTRUMENTS.find((i) => i.symbol === symbol.trim().toUpperCase());

/** What a position size is counted in, for a symbol we do not know. */
export const unitFor = (symbol: string): Instrument["unit"] =>
  instrumentFor(symbol)?.unit ?? "units";
