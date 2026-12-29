import { useSyncExternalStore } from "react";
import { backendConfigured, pullJournal } from "./backend";
import {
  activeUserId,
  attachSync,
  defaultPrefs,
  detachSync,
  freshUserId,
  hydrate,
  pushNow,
  rekeyUser,
  setActiveUser,
  storedWorkspaceFor,
} from "./store";
import type { Prefs, Workspace } from "./types";

/**
 * Who is using the journal.
 *
 * Accounts live in this browser: a PBKDF2 hash of the password in local storage,
 * and the journal for that account in the same place. Nothing is sent anywhere
 * unless a backend has been configured (see `backend.ts`), in which case the
 * journal is also kept there so the same account opens on another device.
 *
 * Signing up hands over a one-time **recovery code**. It is the only way back
 * into a journal whose password has been forgotten, and it never leaves the
 * browser either — so it has to be written down.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string | null;
}

export interface AuthState {
  user: AuthUser | null;
  /** Kept for the router: the stored session is read synchronously. */
  ready: boolean;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export const MIN_PASSWORD = 8;
export const RECOVERY_CODE_LENGTH = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The namespace that existed before anyone signed in: the one a first sign-up claims. */
const guestId = activeUserId();

/* ------------------------------------------------------------------ local DB */

interface LocalRecord extends AuthUser {
  salt: string;
  hash: string;
  iterations: number;
  /** The recovery code, hashed the same way as a password. */
  codeSalt?: string;
  codeHash?: string;
  codeIterations?: number;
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

/**
 * The account id is derived from the email, so signing up with the same address
 * on another device opens the same document on the backend (when there is one)
 * instead of a second, empty journal.
 */
async function idFor(email: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return `u${Math.random().toString(36).slice(2, 14)}`;
  const digest = await subtle.digest("SHA-256", encoder.encode(`journal:${email}`));
  return `u${toBase64(new Uint8Array(digest))
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 20)}`;
}

/* --------------------------------------------------------- recovery codes */

// No I, O, 0 or 1: a code that has been written down by hand should not be
// ambiguous when it is typed back in.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRecoveryCode(): string {
  const bytes = new Uint8Array(RECOVERY_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]);
  return `${chars.slice(0, 5).join("")}-${chars.slice(5).join("")}`;
}

/** Codes are compared without dashes, spaces or case. */
export const normalizeRecoveryCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * Older builds gave every account a random id. The id is derived from the email
 * now, so one account opens one journal on any device with a backend; this moves
 * an existing journal across the first time that account is seen.
 */
async function canonicalise(record: LocalRecord): Promise<LocalRecord> {
  const canonical = await idFor(record.email);
  if (canonical === record.id) return record;
  rekeyUser(record.id, canonical);
  saveLocalRecords(localRecords().map((r) => (r.id === record.id ? { ...r, id: canonical } : r)));
  return { ...record, id: canonical };
}

/* -------------------------------------------------------------- auth state */

let state: AuthState = { user: localSessionUser(), ready: true };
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
 * Binds the store to a signed-in account: its local journal is loaded straight
 * away, and when a backend is configured that copy is pulled over it (or this
 * device's journal is pushed up, if the backend has nothing yet).
 */
async function adopt(user: AuthUser): Promise<void> {
  emit({ user, ready: true });
  const preSignup = storedWorkspaceFor(guestId);
  attachSync(user.id);
  setActiveUser(user.id);
  if (!backendConfigured) return;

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
    // Nothing on the backend yet: seed it from whatever was logged on this
    // device before signing up, so nothing is stranded.
    if (looksLikeJournal(preSignup)) {
      hydrate({ workspace: preSignup as Workspace });
      await pushNow();
    }
  } catch {
    // Offline at sign-in: the local copy for this account is already loaded and
    // edits stay on this device until the backend answers again.
  }
}

// A session outlives reloads: pick the journal back up without a flash.
async function resumeSession(restored: AuthUser): Promise<void> {
  const record = localRecords().find((r) => r.id === restored.id);
  const user = record ? publicUser(await canonicalise(record)) : restored;
  if (user.id !== restored.id) {
    write(SESSION_KEY, JSON.stringify({ userId: user.id }));
    emit({ user });
  }
  attachSync(user.id);
  setActiveUser(user.id);
  if (!backendConfigured) return;
  try {
    const remote = await pullJournal(user.id);
    const payload = remote.payload as { workspace?: Workspace; prefs?: Partial<Prefs> } | null;
    if (!payload?.workspace) return;
    hydrate({
      workspace: { ...payload.workspace },
      prefs: { ...defaultPrefs(), ...(payload.prefs ?? {}) },
    });
  } catch {
    // The local copy is what is on screen.
  }
}

if (state.user) void resumeSession(state.user);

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

export type SignUpResult = { user: AuthUser; recoveryCode: string };

/**
 * The account created but not yet entered: the recovery code has to be seen
 * first, so the session only starts when `confirmSignUp` is called.
 */
let pendingSignUp: string | null = null;

export async function signUp(input: { name: string; email: string; password: string }): Promise<SignUpResult> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const problem = firstProblem({ name, email, password: input.password });
  if (problem) throw new AuthError(problem);

  if (byEmail(email)) {
    throw new AuthError("An account with that email already exists on this device. Sign in instead.");
  }

  const salt = randomSalt();
  const hash = await derive(input.password, salt, ITERATIONS);
  const recoveryCode = makeRecoveryCode();
  const codeSalt = randomSalt();
  const codeHash = await derive(normalizeRecoveryCode(recoveryCode), codeSalt, ITERATIONS);
  const record: LocalRecord = {
    id: await idFor(email),
    name,
    email,
    createdAt: new Date().toISOString(),
    salt,
    hash,
    iterations: ITERATIONS,
    codeSalt,
    codeHash,
    codeIterations: ITERATIONS,
  };
  saveLocalRecords([...localRecords().filter((r) => r.id !== record.id), record]);
  // The journal does not open until the code has been seen and acknowledged.
  pendingSignUp = record.id;
  return { user: publicUser(record), recoveryCode };
}

/** Opens the journal for the account that was just created. */
export async function confirmSignUp(): Promise<AuthUser> {
  const record = localRecords().find((r) => r.id === pendingSignUp);
  pendingSignUp = null;
  if (!record) throw new AuthError("That sign-up has already been finished. Sign in instead.");
  write(SESSION_KEY, JSON.stringify({ userId: record.id }));
  await adopt(publicUser(record));
  return publicUser(record);
}

export async function signIn(input: { email: string; password: string }): Promise<AuthUser> {
  const email = normalizeEmail(input.email);
  if (!email || !input.password) throw new AuthError("Enter your email and password.");

  const record = byEmail(email);
  if (!record) throw new AuthError("No account with that email in this browser yet.");
  if (!record.salt || !record.hash) throw new AuthError("That account is incomplete. Create a new one.");

  const hash = await derive(input.password, record.salt, record.iterations ?? ITERATIONS);
  if (hash !== record.hash) throw new AuthError("That password does not match.");

  const current = await canonicalise(record);
  write(SESSION_KEY, JSON.stringify({ userId: current.id }));
  await adopt(publicUser(current));
  return publicUser(current);
}

/**
 * Ends the session. The account and its journal stay in this browser, just out
 * of view, so signing back in brings everything back.
 */
export async function signOut(): Promise<void> {
  detachSync();
  drop(SESSION_KEY);
  setActiveUser(freshUserId());
  emit({ user: null, ready: true });
}

/**
 * Replaces the password from a signed-in account: the current password is
 * checked first, so a walk-past on an unlocked laptop cannot lock the owner out.
 */
export async function changePassword(input: {
  current: string;
  next: string;
  confirm: string;
}): Promise<string> {
  const user = state.user;
  if (!user) throw new AuthError("Sign in first, then change the password.");
  if (!input.current) throw new AuthError("Enter your current password.");
  if (!input.next) throw new AuthError("Choose a new password.");
  if (input.next.length < MIN_PASSWORD)
    throw new AuthError(`Use at least ${MIN_PASSWORD} characters for the new password.`);
  if (input.next !== input.confirm) throw new AuthError("The two new passwords do not match.");
  if (input.next === input.current) throw new AuthError("The new password has to be different from the old one.");

  const record = localRecords().find((r) => r.id === user.id);
  if (!record) throw new AuthError("That account is not in this browser any more. Sign in again.");
  const current = await derive(input.current, record.salt, record.iterations ?? ITERATIONS);
  if (current !== record.hash) throw new AuthError("That current password does not match.");

  const salt = randomSalt();
  const hash = await derive(input.next, salt, ITERATIONS);
  saveLocalRecords(
    localRecords().map((r) => (r.id === record.id ? { ...r, salt, hash, iterations: ITERATIONS } : r)),
  );
  return "Password changed. Use the new one the next time you sign in.";
}

/**
 * Issues a fresh recovery code for the signed-in account, after checking the
 * password. The old code stops working the moment this returns.
 */
export async function resetRecoveryCode(current: string): Promise<string> {
  const user = state.user;
  if (!user) throw new AuthError("Sign in first, then ask for a new code.");
  if (!current) throw new AuthError("Enter your current password.");
  const record = localRecords().find((r) => r.id === user.id);
  if (!record) throw new AuthError("That account is not in this browser any more. Sign in again.");
  const typed = await derive(current, record.salt, record.iterations ?? ITERATIONS);
  if (typed !== record.hash) throw new AuthError("That current password does not match.");

  const recoveryCode = makeRecoveryCode();
  const codeSalt = randomSalt();
  const codeHash = await derive(normalizeRecoveryCode(recoveryCode), codeSalt, ITERATIONS);
  saveLocalRecords(
    localRecords().map((r) =>
      r.id === record.id ? { ...r, codeSalt, codeHash, codeIterations: ITERATIONS } : r,
    ),
  );
  return recoveryCode;
}

/**
 * Gets a forgotten password back with the recovery code handed over at sign-up.
 * The code is checked against its own hash, then replaced: a code that has been
 * used once is no longer good for anything.
 */
export async function recoverPassword(input: {
  email: string;
  code: string;
  next: string;
  confirm: string;
}): Promise<{ recoveryCode: string }> {
  const email = normalizeEmail(input.email);
  if (emailProblem(email)) throw new AuthError("Enter the email you signed up with.");
  const code = normalizeRecoveryCode(input.code);
  if (code.length !== RECOVERY_CODE_LENGTH)
    throw new AuthError(`A recovery code is ${RECOVERY_CODE_LENGTH} characters, like ABCDE-FGHJK.`);
  if (!input.next) throw new AuthError("Choose a new password.");
  if (input.next.length < MIN_PASSWORD)
    throw new AuthError(`Use at least ${MIN_PASSWORD} characters for the new password.`);
  if (input.next !== input.confirm) throw new AuthError("The two passwords do not match.");

  const record = byEmail(email);
  const refusal = new AuthError("That email and recovery code do not match an account in this browser.");
  if (!record?.codeSalt || !record.codeHash) throw refusal;

  const typed = await derive(code, record.codeSalt, record.codeIterations ?? ITERATIONS);
  if (typed !== record.codeHash) throw refusal;

  const recoveryCode = makeRecoveryCode();
  const salt = randomSalt();
  const hash = await derive(input.next, salt, ITERATIONS);
  const codeSalt = randomSalt();
  const codeHash = await derive(normalizeRecoveryCode(recoveryCode), codeSalt, ITERATIONS);
  saveLocalRecords(
    localRecords().map((r) =>
      r.id === record.id
        ? { ...r, salt, hash, iterations: ITERATIONS, codeSalt, codeHash, codeIterations: ITERATIONS }
        : r,
    ),
  );
  return { recoveryCode };
}
