import { useSyncExternalStore } from "react";
import { cloudSession, cloudSignIn, cloudSignOut, cloudSignUp, cloudMode, explainCloudError, onCloudAuthChange, pullJournal } from "./cloud";
import { cloudBacked } from "./storage-mode";
import { activeUserId, attachCloud, defaultPrefs, detachCloud, freshUserId, hydrate, pushNow, setActiveUser, storedWorkspaceFor } from "./store";
import type { Prefs, Workspace } from "./types";

/**
 * Who is using the journal.
 *
 * Two modes, same interface:
 *
 * - **cloud** (Supabase) — email + password handled by Supabase Auth, and one
 *   `journals` row per user behind row-level security. Signing in on any device
 *   brings the journal with you.
 * - **local** — the fallback when no project is configured or the browser is
 *   offline at boot: a PBKDF2 hash in this browser, and the journal only here.
 *
 * `authMode` says which one is live, so the UI can be honest about it.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string | null;
}

export interface AuthState {
  user: AuthUser | null;
  /** False until a stored cloud session has been checked, so nobody sees a login flash. */
  ready: boolean;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export const authMode: "cloud" | "local" = cloudBacked ? "cloud" : "local";
export const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The namespace that existed before anyone signed in: the one a first sign-up claims. */
const guestId = activeUserId();

/* ------------------------------------------------------------------ local DB */

interface LocalRecord extends AuthUser {
  salt: string;
  hash: string;
  iterations: number;
}

const USERS_KEY = "fillbook.auth.users";
const SESSION_KEY = "fillbook.auth.session";
const ITERATIONS = 150_000;

const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

function write(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Kept in memory for this session.
  }
}

function drop(key: string) {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing stored, or storage is blocked.
  }
}

function localRecords(): LocalRecord[] {
  const raw = read(USERS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalRecord[]) : [];
  } catch {
    return [];
  }
}

const saveLocalRecords = (list: LocalRecord[]) => write(USERS_KEY, JSON.stringify(list));
const byEmail = (email: string) => localRecords().find((u) => u.email === email);

const publicUser = (record: LocalRecord): AuthUser => ({
  id: record.id,
  name: record.name,
  email: record.email,
  createdAt: record.createdAt,
});

function localSessionUser(): AuthUser | null {
  const raw = read(SESSION_KEY);
  if (!raw) return null;
  try {
    const { userId } = JSON.parse(raw) as { userId?: string };
    const record = localRecords().find((u) => u.id === userId);
    return record ? publicUser(record) : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ crypto */

const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

async function derive(password: string, salt: string, iterations: number): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new AuthError(
      "This browser can't create a secure account here. Open the journal over HTTPS or on localhost.",
    );
  }
  const material = await subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations },
    material,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

/* -------------------------------------------------------------- auth state */

let state: AuthState = { user: cloudMode ? null : localSessionUser(), ready: !cloudMode };
const listeners = new Set<() => void>();

function emit(next: Partial<AuthState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useAuthState = (): AuthState => useSyncExternalStore(subscribe, () => state);
export const useAuth = (): AuthUser | null => useAuthState().user;
export const currentUser = (): AuthUser | null => state.user;
export const isSignedIn = (): boolean => state.user !== null;

/* ------------------------------------------------------------------ adoption */

function looksLikeJournal(workspace: Workspace | null): boolean {
  if (!workspace) return false;
  return (
    workspace.accounts.length > 0 ||
    workspace.trades.length > 0 ||
    workspace.readingList.length > 0 ||
    Object.keys(workspace.journal ?? {}).length > 0
  );
}

/**
 * Binds the store to a signed-in account and loads its journal: from the cloud
 * when this account has saved one, otherwise from whatever was logged on this
 * device before signing up, which is then pushed so nothing is stranded.
 */
let adopting: string | null = null;

async function adopt(user: AuthUser): Promise<void> {
  emit({ user, ready: true });
  if (authMode !== "cloud") return;
  // Supabase announces the new session while signUp/signIn is still resolving, so
  // both paths can arrive here; only the first should fetch.
  if (adopting === user.id) return;
  adopting = user.id;
  try {
    await adoptJournal(user);
  } finally {
    adopting = null;
  }
}

async function adoptJournal(user: AuthUser): Promise<void> {

  const preSignup = storedWorkspaceFor(guestId);

  attachCloud(user.id);
  setActiveUser(user.id);

  try {
    const remote = await pullJournal(user.id);
    const payload = remote.payload as { workspace?: Workspace; prefs?: Partial<Prefs> } | null;
    if (payload?.workspace) {
      hydrate({
        workspace: { ...payload.workspace },
        prefs: { ...defaultPrefs(), ...(payload.prefs ?? {}) },
      });
      return;
    }
    // No row yet: seed from the pre-signup namespace if this device had a journal.
    if (looksLikeJournal(preSignup)) {
      hydrate({ workspace: preSignup as Workspace });
      await pushNow();
    }
  } catch {
    // Offline at sign-in: the local cache for this account (if any) is already loaded,
    // edits queue up and the settings panel shows the failure.
  }
}

// Sessions outlive reloads; check once, before the router decides where to go.
if (cloudMode) {
  void cloudSession().then((existing) => {
    if (existing) void adopt(existing.user);
    else emit({ ready: true });
  });

  onCloudAuthChange((user) => {
    if (!user) {
      if (state.user) {
        detachCloud();
        emit({ user: null, ready: true });
      }
      return;
    }
    if (state.user?.id === user.id) return;
    void adopt(user);
  });
}

/* -------------------------------------------------------------- validation */

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function emailProblem(email: string): string | null {
  const clean = normalizeEmail(email);
  if (!clean) return "Enter your email address.";
  if (!EMAIL_RE.test(clean)) return "That email address does not look right.";
  return null;
}

export function passwordProblem(password: string): string | null {
  if (!password) return "Enter a password.";
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  return null;
}

export function nameProblem(name: string): string | null {
  if (!name.trim()) return "Tell us what to call you.";
  if (name.trim().length > 60) return "Keep the name under 60 characters.";
  return null;
}

function firstProblem(input: { name?: string; email: string; password: string }): string | null {
  return (
    (input.name === undefined ? null : nameProblem(input.name)) ??
    emailProblem(input.email) ??
    passwordProblem(input.password)
  );
}

/* ------------------------------------------------------------------- public */

export type SignUpResult = { user: AuthUser; needsConfirmation: boolean };

export async function signUp(input: { name: string; email: string; password: string }): Promise<SignUpResult> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const problem = firstProblem({ name, email, password: input.password });
  if (problem) throw new AuthError(problem);

  if (authMode === "cloud") {
    try {
      const { user, needsConfirmation } = await cloudSignUp({ name, email, password: input.password });
      if (needsConfirmation) return { user, needsConfirmation: true };
      await adopt(user);
      return { user, needsConfirmation: false };
    } catch (error) {
      throw new AuthError(explainCloudError(error));
    }
  }

  if (byEmail(email)) {
    throw new AuthError("An account with that email already exists on this device. Sign in instead.");
  }
  const salt = randomSalt();
  const hash = await derive(input.password, salt, ITERATIONS);
  const record: LocalRecord = {
    id: activeUserId(),
    name,
    email,
    createdAt: new Date().toISOString(),
    salt,
    hash,
    iterations: ITERATIONS,
  };
  saveLocalRecords([...localRecords(), record]);
  write(SESSION_KEY, JSON.stringify({ userId: record.id }));
  setActiveUser(record.id);
  emit({ user: publicUser(record), ready: true });
  return { user: publicUser(record), needsConfirmation: false };
}

export async function signIn(input: { email: string; password: string }): Promise<AuthUser> {
  const email = normalizeEmail(input.email);
  if (!email || !input.password) throw new AuthError("Enter your email and password.");

  if (authMode === "cloud") {
    try {
      const user = await cloudSignIn(email, input.password);
      await adopt(user);
      return user;
    } catch (error) {
      throw new AuthError(explainCloudError(error));
    }
  }

  const record = byEmail(email);
  if (!record) throw new AuthError("No account with that email on this device yet.");
  if (!record.salt || !record.hash) throw new AuthError("That account is incomplete. Create a new one.");

  const hash = await derive(input.password, record.salt, record.iterations ?? ITERATIONS);
  if (hash !== record.hash) throw new AuthError("That password does not match.");

  write(SESSION_KEY, JSON.stringify({ userId: record.id }));
  setActiveUser(record.id);
  emit({ user: publicUser(record), ready: true });
  return publicUser(record);
}

/**
 * Ends the session. In cloud mode the journal stays on the server; locally the
 * account's keys stay in storage, just out of view.
 */
export async function signOut(): Promise<void> {
  if (authMode === "cloud") {
    detachCloud();
    await cloudSignOut();
  }
  drop(SESSION_KEY);
  setActiveUser(freshUserId());
  emit({ user: null, ready: true });
}
