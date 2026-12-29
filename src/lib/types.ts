/** A calendar day in the trader's own timezone, as YYYY-MM-DD. */
export type DayKey = string;
/** A calendar month, as YYYY-MM. */
export type MonthKey = string;
/** A wall-clock moment, as YYYY-MM-DDTHH:mm. Trades keep the time the trader saw. */
export type LocalTime = string;

export const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "CHF", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

export type Unit = "money" | "r";
export type Side = "long" | "short";
export type Outcome = "win" | "even" | "loss";
export type Theme = "dark" | "light" | "warm";
/** 0 is Sunday, 1 is Monday, 6 is Saturday. */
export type WeekStart = 0 | 1 | 6;
export type BarMode = "day" | "week" | "month";

export const BIASES = ["Bullish", "Neutral", "Bearish"] as const;
export type Bias = (typeof BIASES)[number];

export const EMOTIONS = [
  "Calm",
  "Focused",
  "Confident",
  "Anxious",
  "Impatient",
  "Frustrated",
  "Tired",
] as const;
export type Emotion = (typeof EMOTIONS)[number];

export const MISTAKES = [
  "Entered early",
  "Chased the entry",
  "Closed too early",
  "Moved the stop",
  "No stop loss",
  "Oversized",
  "Held past plan",
  "Traded into news",
  "Revenge trade",
  "Not in the plan",
  "Ignored higher timeframe",
];

export const FEELINGS = [
  "Calm",
  "Focused",
  "Confident",
  "Neutral",
  "Hesitant",
  "Anxious",
  "Frustrated",
  "Overconfident",
  "FOMO",
  "Tired",
];

/** What kind of account this is. Older saves have no kind and read as "real". */
export const ACCOUNT_KINDS = ["real", "prop", "demo", "other"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  real: "Real",
  prop: "Prop firm",
  demo: "Demo",
  other: "Other",
};

/** Where a prop challenge stands. "live" is the funded account a challenge pays out. */
export const PROP_PHASES = ["phase1", "phase2", "live", "other"] as const;
export type PropPhase = (typeof PROP_PHASES)[number];

export const PROP_PHASE_LABELS: Record<PropPhase, string> = {
  phase1: "Phase 1",
  phase2: "Phase 2",
  live: "Live / funded",
  other: "Other phase",
};

/** "active" is the only status that keeps an account in the dashboard by default. */
export const ACCOUNT_STATUSES = ["active", "passed", "failed", "deactivated"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  active: "Active",
  passed: "Passed",
  failed: "Failed",
  deactivated: "Deactivated",
};

export interface Account {
  id: string;
  name: string;
  currency: Currency;
  startingBalance: number;
  /** Share of the starting balance assumed at risk when a trade has no stop. */
  defaultRiskPct: number;
  /** Personal live account, prop challenge, demo or something else. */
  kind?: AccountKind;
  /** The firm behind a prop account, e.g. FTMO, Topstep. */
  firm?: string;
  /** The stage of a prop challenge. Only kept while kind is "prop". */
  phase?: PropPhase;
  /** The trader's own name for the phase, used when phase is "other". */
  phaseLabel?: string;
  /** The trader's own name for the account kind, used when kind is "other". */
  kindLabel?: string;
  /** Active until it is passed, failed or switched off by hand. */
  status?: AccountStatus;
  /** A line the trader keeps with the account when it is closed out. */
  statusNote?: string;
}

/**
 * Only what the trader knows is stored. Net P&L, R, outcome and every
 * statistic on screen are derived from these fields.
 */
export interface Trade {
  id: string;
  accountId: string;
  symbol: string;
  side: Side;
  setup: string;
  openedAt: LocalTime;
  /** null while the position is still open. */
  closedAt: LocalTime | null;
  quantity: number;
  /** Money per 1.00 of price movement per unit: 1 for shares, 20 for NQ. */
  pointValue: number;
  entry: number;
  exit: number | null;
  stop: number | null;
  /** Planned target, for the reward to risk shown on the trade. */
  takeProfit?: number;
  /** Base units in one lot, as the instrument was traded. */
  lotSize?: number;
  /** Net P&L entered by hand, which wins over the prices. */
  net?: number;
  /** Money put at risk, entered by hand. Wins over the stop distance when set. */
  risk?: number;
  /** The same risk as a share of the balance, kept when it was entered that way. */
  riskPct?: number;
  /** Result chosen by hand: win, breakeven or loss. */
  result?: Outcome;
  fees: number;
  followedPlan: boolean;
  mistakes: string[];
  feelings?: string[];
  note?: string;
  /** Two chart pictures, stored as compressed data URLs. */
  screenshots?: { before?: string; after?: string; note?: string };
}

export interface JournalEntry {
  day: DayKey;
  bias: Bias;
  emotion: Emotion;
  /** 1 to 10. */
  discipline: number;
  analysis: string;
  lessons: string;
}

/**
 * An instrument the trader defined themselves, for anything the built-in list
 * does not carry: a broker's exotic pair, a CFD, a small-cap, a spread bet.
 * `pointValue` is the money made or lost on a 1.00 move of one unit, which is
 * the only number the P&L maths actually needs.
 */
export interface CustomInstrument {
  symbol: string;
  pointValue: number;
  unit: "lots" | "contracts" | "shares" | "units";
}

export interface Prefs {
  theme: Theme;
  /** Instruments beyond the built-in list, saved for the next trade. */
  instruments: CustomInstrument[];
  weekStart: WeekStart;
  /** Results within this many R of zero count as breakeven. */
  breakevenBand: number;
  /** Where the trader is: every date and time on screen uses this zone. */
  timeZone: string;
  /** How wide the dashboard is allowed to run. */
  dashSize: DashSize;
  /** Corner radius on cards, popovers and fields. */
  radius: number;
  /** A tint laid over the theme's background colour. */
  bgTone: BgTone;
  /** How much the cards stand off the page. */
  cardStyle: CardStyle;
}

export type DashSize = "min" | "med" | "full";
export type BgTone = "ink" | "slate" | "moss" | "clay" | "plum";
export type CardStyle = "flat" | "soft" | "elevated";

export const DASH_SIZES: { value: DashSize; label: string; hint: string }[] = [
  { value: "min", label: "Minimized", hint: "Narrow column, shorter charts." },
  { value: "med", label: "Medium", hint: "Comfortable width, room to read." },
  { value: "full", label: "Full", hint: "Fills the screen, tallest charts." },
];

export const RADII: { value: number; label: string }[] = [
  { value: 4, label: "Square" },
  { value: 12, label: "Soft" },
  { value: 20, label: "Rounded" },
];

export const BG_TONES: { value: BgTone; label: string; tint: string }[] = [
  { value: "ink", label: "Ink", tint: "" },
  { value: "slate", label: "Slate", tint: "oklch(0.62 0.05 245)" },
  { value: "moss", label: "Moss", tint: "oklch(0.62 0.05 155)" },
  { value: "clay", label: "Clay", tint: "oklch(0.68 0.05 55)" },
  { value: "plum", label: "Plum", tint: "oklch(0.5 0.15 305)" },
];

export const CARD_STYLES: { value: CardStyle; label: string }[] = [
  { value: "flat", label: "Flat" },
  { value: "soft", label: "Soft" },
  { value: "elevated", label: "Elevated" },
];

export interface ChecklistItem {
  id: string;
  text: string;
  note?: string;
}

/** The three rules this journal was set up with; editable and resettable. */
export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  {
    id: "news",
    text: "NO high impact news",
    note: "if i see multiple high impact news i have to knew that i have to stay from market that day",
  },
  {
    id: "risk",
    text: "risk 1% per trade",
    note: "just risking 1% of the trade and always. calculate the risk with position sizing calculate",
  },
  {
    id: "size",
    text: "The position sizing should be less",
    note: "eventually have to limit that i will not take so much dollar of risk",
  },
];

export interface ReadingItem {
  id: string;
  title: string;
  note?: string;
  done: boolean;
}

export interface Workspace {
  accounts: Account[];
  trades: Trade[];
  journal: Record<DayKey, JournalEntry>;
  readingList: ReadingItem[];
  checklist: ChecklistItem[];
}

/** The zone this journal was written in. */
export const DEFAULT_ZONE = "America/New_York";

export const ZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Tokyo",
  "Australia/Sydney",
  "UTC",
] as const;
