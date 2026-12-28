import { useSyncExternalStore } from "react";
import type {
  Account,
  AccountStatus,
  DayKey,
  JournalEntry,
  Prefs,
  ReadingItem,
  Trade,
  Workspace,
} from "./types";
import { normalizeAccount } from "./account";
import { DEFAULT_CHECKLIST, DEFAULT_ZONE } from "./types";

/* ----------------------------------------------------------------- storage */

// localStorage can be missing or blocked (private windows, embedded previews).
// The app then runs from memory instead of failing.
const memory = new Map<string, string>();
const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string) {
    memory.set(key, value);
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Kept in memory for this session.
    }
  },
};

const makeId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/**
 * Everything is saved under a user id, so preferences stay with the person.
 * The id changes when somebody signs in or out; see setActiveUser below.
 */
function readUserId(): string {
  const saved = storage.get("fillbook.user");
  if (saved) return saved;
  const id = makeId();
  storage.set("fillbook.user", id);
  return id;
}
let userId = readUserId();
const key = (name: string) => `fillbook.${userId}.${name}`;

function readJson<T>(name: string): T | null {
  const raw = storage.get(key(name));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
const writeJson = (name: string, value: unknown) => storage.set(key(name), JSON.stringify(value));

/* ------------------------------------------------------------------- state */

export interface State {
  prefs: Prefs;
  workspace: Workspace;
}

const DEFAULT_PREFS: Prefs = {
  theme: "light",
  weekStart: 1,
  breakevenBand: 0.1,
  timeZone: DEFAULT_ZONE,
  dashSize: "med",
  radius: 12,
  bgTone: "ink",
  cardStyle: "soft",
};

const EMPTY: Workspace = { accounts: [], trades: [], journal: {}, readingList: [], checklist: DEFAULT_CHECKLIST };

/**
 * The journal starts empty: no trades, no accounts, no journal entries.
 * Earlier builds saved demo data under other names, so those keys are removed
 * once here and never read again.
 */
const LEGACY = ["workspace", "sample", "personal", "active"];
function purgeLegacy() {
  for (const name of LEGACY) {
    memory.delete(key(name));
    try {
      window.localStorage.removeItem(key(name));
    } catch {
      // Nothing stored, or storage is blocked.
    }
  }
}

function load(): State {
  const saved = readJson<Workspace>("journal");
  return {
    prefs: { ...DEFAULT_PREFS, ...readJson<Partial<Prefs>>("prefs") },
    workspace: saved ? { ...EMPTY, ...saved } : EMPTY,
  };
}

purgeLegacy();

let state = load();
const listeners = new Set<() => void>();

function commit(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

// Another tab saved something: pick it up instead of overwriting it later.
window.addEventListener("storage", (e) => {
  if (!e.key?.startsWith(`fillbook.${userId}.`)) return;
  state = load();
  listeners.forEach((l) => l());
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useStore = <T,>(select: (s: State) => T): T =>
  useSyncExternalStore(subscribe, () => select(state));

export const workspaceOf = (s: State) => s.workspace;
export const getState = () => state;

/** The id every read and write is currently namespaced under. */
export const activeUserId = () => userId;

/** A brand-new, empty namespace: what a signed-out visitor sees. */
export const freshUserId = () => makeId();

/**
 * Points the store at another user's data. Signing in reloads that person's
 * journal; signing out drops back to an empty namespace without deleting
 * anything, because the old keys are simply no longer read.
 */
export function setActiveUser(id: string) {
  if (id === userId) return;
  userId = id;
  storage.set("fillbook.user", id);
  state = load();
  listeners.forEach((l) => l());
}

/* ----------------------------------------------------------------- actions */

function saveWorkspace(ws: Workspace) {
  writeJson("journal", ws);
  commit({ workspace: ws });
}

function edit(change: (ws: Workspace) => Partial<Workspace>) {
  saveWorkspace({ ...state.workspace, ...change(state.workspace) });
}

export const actions = {
  setPrefs(patch: Partial<Prefs>) {
    const prefs = { ...state.prefs, ...patch };
    writeJson("prefs", prefs);
    commit({ prefs });
  },
  clearWorkspace() {
    saveWorkspace(EMPTY);
  },
  saveAccount(input: Omit<Account, "id"> & { id?: string }): string {
    const id = input.id ?? makeId();
    // Kind, phase and status are tidied here so every writer saves the same shape.
    const account = normalizeAccount({ ...input, id });
    edit((ws) => ({
      accounts: ws.accounts.some((a) => a.id === id)
        ? ws.accounts.map((a) => (a.id === id ? account : a))
        : [...ws.accounts, account],
    }));
    return id;
  },
  /** Passing or failing a challenge closes the account without deleting its trades. */
  setAccountStatus(id: string, status: AccountStatus) {
    edit((ws) => ({
      accounts: ws.accounts.map((a) => (a.id === id ? normalizeAccount({ ...a, status }) : a)),
    }));
  },
  deleteAccount(id: string) {
    edit((ws) => ({
      accounts: ws.accounts.filter((a) => a.id !== id),
      trades: ws.trades.filter((t) => t.accountId !== id),
    }));
  },
  saveTrade(trade: Omit<Trade, "id"> & { id?: string }): string {
    const id = trade.id ?? makeId();
    edit((ws) => ({
      trades: ws.trades.some((t) => t.id === id)
        ? ws.trades.map((t) => (t.id === id ? { ...trade, id } : t))
        : [...ws.trades, { ...trade, id }],
    }));
    return id;
  },
  importTrades(trades: Omit<Trade, "id">[]) {
    edit((ws) => ({ trades: [...ws.trades, ...trades.map((t) => ({ ...t, id: makeId() }))] }));
  },
  deleteTrade(id: string) {
    edit((ws) => ({ trades: ws.trades.filter((t) => t.id !== id) }));
  },
  saveEntry(entry: JournalEntry) {
    edit((ws) => ({ journal: { ...ws.journal, [entry.day]: entry } }));
  },
  deleteEntry(day: DayKey) {
    edit((ws) => {
      const journal = { ...ws.journal };
      delete journal[day];
      return { journal };
    });
  },
  addReading(title: string, note?: string) {
    edit((ws) => ({
      readingList: [...ws.readingList, { id: makeId(), title, note, done: false }],
    }));
  },
  toggleReading(id: string) {
    edit((ws) => ({
      readingList: ws.readingList.map((r) => (r.id === id ? { ...r, done: !r.done } : r)),
    }));
  },
  removeReading(id: string) {
    edit((ws) => ({ readingList: ws.readingList.filter((r) => r.id !== id) }));
  },
  saveChecklist(checklist: Workspace["checklist"]) {
    edit(() => ({ checklist }));
  },
  resetChecklist() {
    edit(() => ({ checklist: DEFAULT_CHECKLIST }));
  },
  /** Restores a backup file, keeping anything already in place until it lands. */
  restore(data: Partial<Workspace>) {
    saveWorkspace({
      accounts: Array.isArray(data.accounts) ? data.accounts : [],
      trades: Array.isArray(data.trades) ? data.trades : [],
      journal: data.journal && typeof data.journal === "object" ? data.journal : {},
      readingList: Array.isArray(data.readingList) ? data.readingList : [],
      checklist: Array.isArray(data.checklist) ? data.checklist : DEFAULT_CHECKLIST,
    });
  },
  readingItem: (): ReadingItem => ({ id: "", title: "", done: false }),
};
