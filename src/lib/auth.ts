import { useSyncExternalStore } from "react";
import { activeUserId, freshUserId, setActiveUser } from "./store";

/**
 * Local accounts.
 *
 * There is no server behind this journal: trades, notes and screenshots are
 * already stored in this browser, and the account that guards them is stored the
 * same way. Passwords are never kept — only a PBKDF2-SHA256 hash and its salt —
 * so the file is not readable at a glance, and each account keeps its own
 * journal (storage is namespaced by user id).
 *
 * What it is not: protection from someone with the developer console on this
 * device, and not a way to reach the same journal from another computer. Both
 * are called out in the UI rather than quietly implied.
 */

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
  iterations: number;
  createdAt: string;
}

export interface AuthState {
  user: LocalUser | null;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

const USERS_KEY = "fillbook.auth.users";
const SESSION_KEY = "fillbook.auth.session";

/** Enough to make guessing expensive, few enough to keep sign-in instant. */
const ITERATIONS = 150_000;

export const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ----------------------------------------------------------------- storage */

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
    // Kept in memory for this session, like the journal store does.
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

/* ------------------------------------------------------------------ records */

function users(): LocalUser[] {
  const raw = read(USERS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalUser[]) : [];
  } catch {
    return [];
  }
}

const saveUsers = (list: LocalUser[]) => write(USERS_KEY, JSON.stringify(list));

const byEmail = (email: string) => users().find((u) => u.email === email);

function sessionUserId(): string | null {
  const raw = read(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { userId?: unknown };
    return typeof parsed.userId === "string" ? parsed.userId : null;
  } catch {
    return null;
  }
}

function resolve(): LocalUser | null {
  const id = sessionUserId();
  if (!id) return null;
  return users().find((u) => u.id === id) ?? null;
}

let state: AuthState = { user: resolve() };
const listeners = new Set<() => void>();

function emit() {
  state = { user: resolve() };
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The signed-in account, or null. Also the gate the router uses. */
export const useAuth = (): LocalUser | null =>
  useSyncExternalStore(subscribe, () => state.user);

export const currentUser = (): LocalUser | null => state.user;
export const isSignedIn = (): boolean => state.user !== null;

// Signing in on another tab should not leave this one on a stale screen.
window.addEventListener("storage", (e) => {
  if (e.key === USERS_KEY || e.key === SESSION_KEY) {
    const previous = state.user?.id ?? null;
    state = { user: resolve() };
    const next = state.user?.id ?? null;
    if (next) setActiveUser(next);
    else if (previous) setActiveUser(freshUserId());
    listeners.forEach((l) => l());
  }
});

/* -------------------------------------------------------------------- crypto */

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
  const material = await subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations },
    material,
    256,
  );
  return toBase64(new Uint8Array(bits));
}

/* -------------------------------------------------------------------- public */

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

/**
 * Creates an account and signs it in.
 *
 * The first account on a browser inherits whatever was logged before signing up
 * (the journal has always worked without an account), so nothing is stranded.
 * Later accounts start from an empty journal.
 */
export async function signUp(input: { name: string; email: string; password: string }): Promise<LocalUser> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);

  const problem = nameProblem(name) ?? emailProblem(email) ?? passwordProblem(input.password);
  if (problem) throw new AuthError(problem);
  if (byEmail(email)) {
    throw new AuthError("An account with that email already exists on this device. Sign in instead.");
  }

  const salt = randomSalt();
  const hash = await derive(input.password, salt, ITERATIONS);
  const id = activeUserId();

  const user: LocalUser = {
    id,
    name,
    email,
    salt,
    hash,
    iterations: ITERATIONS,
    createdAt: new Date().toISOString(),
  };

  saveUsers([...users(), user]);
  write(SESSION_KEY, JSON.stringify({ userId: id }));
  setActiveUser(id);
  emit();
  return user;
}

export async function signIn(input: { email: string; password: string }): Promise<LocalUser> {
  const email = normalizeEmail(input.email);
  if (!email || !input.password) throw new AuthError("Enter your email and password.");

  const user = byEmail(email);
  if (!user) throw new AuthError("No account with that email on this device yet.");
  if (!user.salt || !user.hash) throw new AuthError("That account is incomplete. Create a new one.");

  const hash = await derive(input.password, user.salt, user.iterations ?? ITERATIONS);
  if (hash !== user.hash) throw new AuthError("That password does not match.");

  write(SESSION_KEY, JSON.stringify({ userId: user.id }));
  setActiveUser(user.id);
  emit();
  return user;
}

/**
 * Ends the session and hides the journal behind the sign-in screen again. The
 * account's trades stay exactly where they were, under its own storage keys.
 */
export function signOut() {
  drop(SESSION_KEY);
  setActiveUser(freshUserId());
  emit();
}
