import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL, cloudConfigured } from "./cloud-config";

/**
 * The cloud half of the journal: Supabase auth plus one row per trader.
 *
 * Everything here is optional. If the project is unreachable the app keeps
 * working from the local cache in `store.ts`, and the UI shows a sync status
 * instead of pretending the save landed.
 */

export interface CloudUser {
  id: string;
  name: string;
  email: string;
  createdAt: string | null;
}

/** What one row holds: the whole journal plus the prefs that belong with it. */
export interface JournalPayload {
  workspace: unknown;
  prefs: unknown;
  savedAt: string;
}

export interface RemoteJournal {
  payload: JournalPayload | null;
  updatedAt: string | null;
}

export const cloudMode = cloudConfigured;

const client: SupabaseClient | null = cloudConfigured
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // The app uses hash routing for its own screens; Supabase must not read it.
        detectSessionInUrl: false,
        storageKey: "fillbook.auth.cloud",
      },
    })
  : null;

export const cloudClient = (): SupabaseClient | null => client;

function nameFrom(session: Session): string {
  const meta = session.user.user_metadata ?? {};
  const named = typeof meta.name === "string" ? meta.name : typeof meta.full_name === "string" ? meta.full_name : "";
  const email = session.user.email ?? "";
  return named.trim() || email.split("@")[0] || "Trader";
}

export function toCloudUser(session: Session | null): CloudUser | null {
  if (!session?.user) return null;
  return {
    id: session.user.id,
    name: nameFrom(session),
    email: session.user.email ?? "",
    createdAt: session.user.created_at ?? null,
  };
}

/* ---------------------------------------------------------------------- auth */

/** The session that survived the last visit, if any. */
export async function cloudSession(): Promise<{ user: CloudUser; session: Session } | null> {
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    const user = toCloudUser(data.session);
    return user && data.session ? { user, session: data.session } : null;
  } catch {
    return null;
  }
}

export async function cloudSignUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: CloudUser; needsConfirmation: boolean }> {
  if (!client) throw new Error("Cloud sign-up is not configured.");
  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { name: input.name } },
  });
  if (error) throw error;
  if (!data.user) throw new Error("That email is already registered. Sign in instead.");

  const user: CloudUser = {
    id: data.user.id,
    name: input.name,
    email: data.user.email ?? input.email,
    createdAt: data.user.created_at ?? null,
  };
  // With "confirm email" switched on, Supabase returns a user but no session.
  return { user, needsConfirmation: !data.session };
}

export async function cloudSignIn(email: string, password: string): Promise<CloudUser> {
  if (!client) throw new Error("Cloud sign-in is not configured.");
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const user = toCloudUser(data.session);
  if (!user) throw new Error("Sign-in did not return a session.");
  return user;
}

/** `local` by default: signing out on the phone must not sign out the laptop. */
export async function cloudSignOut(scope: "local" | "global" = "local"): Promise<void> {
  if (!client) return;
  try {
    await client.auth.signOut({ scope });
  } catch {
    // A failed sign-out must still clear the local view; the caller does that.
  }
}

/** Fires when the session changes in another tab, or when a token refreshes. */
export function onCloudAuthChange(handler: (user: CloudUser | null) => void) {
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((_event, session) => {
    handler(toCloudUser(session));
  });
  return () => data.subscription.unsubscribe();
}

/** Where Supabase should send someone who clicks a link in a reset email.
 *  No hash: the app routes on the hash, and Supabase appends its tokens there. */
export function resetRedirectUrl(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}`;
}

/** Asks Supabase to email a one-use link. Unknown addresses look the same from
 *  here on purpose — otherwise the form would double as an account finder. */
export async function cloudRequestReset(email: string): Promise<void> {
  if (!client) throw new Error("Password reset is not configured.");
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: resetRedirectUrl() });
  if (error) throw error;
}

/** Replaces the password of whoever the current session belongs to. */
export async function cloudUpdatePassword(password: string): Promise<void> {
  if (!client) throw new Error("Password changes are not configured.");
  const { error } = await client.auth.updateUser({ password });
  if (error) throw error;
}

/**
 * Proves the trader knows the current password before a new one is accepted.
 * Signing in again also refreshes the token, so the change happens in a live
 * session rather than a stale one.
 */
export async function cloudReauthenticate(email: string, password: string): Promise<void> {
  if (!client) throw new Error("Password changes are not configured.");
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** The pieces a reset link carries, lifted out of the address bar by lib/recovery. */
export interface RecoveryTicket {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  error?: string;
}

/** Turns a reset link into a session, so the trader can pick a new password. */
export async function cloudAdoptRecovery(ticket: RecoveryTicket): Promise<CloudUser | null> {
  if (!client) return null;
  try {
    if (ticket.code) {
      const { data, error } = await client.auth.exchangeCodeForSession(ticket.code);
      if (error) return null;
      return toCloudUser(data.session);
    }
    if (!ticket.accessToken || !ticket.refreshToken) return null;
    const { data, error } = await client.auth.setSession({
      access_token: ticket.accessToken,
      refresh_token: ticket.refreshToken,
    });
    if (error) return null;
    return toCloudUser(data.session);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------- journal */

const TABLE = "journals";

interface Row {
  data?: JournalPayload | null;
  updated_at?: string | null;
}

export async function pullJournal(userId: string): Promise<RemoteJournal> {
  if (!client) return { payload: null, updatedAt: null };
  const { data, error } = await client
    .from(TABLE)
    .select("data, updated_at")
    .eq("user_id", userId)
    .maybeSingle<Row>();
  if (error) throw new Error(error.message);
  const payload = data?.data ?? null;
  return { payload, updatedAt: data?.updated_at ?? null };
}

export async function pushJournal(userId: string, payload: JournalPayload): Promise<string | null> {
  if (!client) return null;
  const { data, error } = await client
    .from(TABLE)
    .upsert({ user_id: userId, data: payload }, { onConflict: "user_id" })
    .select("updated_at")
    .single<Row>();
  if (error) throw new Error(error.message);
  return data?.updated_at ?? null;
}

/** Turns a Supabase failure into something a trader can read. */
export function explainCloudError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) return "That email and password do not match.";
  if (lower.includes("email not confirmed"))
    return "Check your email for the confirmation link, then sign in.";
  if (lower.includes("already registered") || lower.includes("already been registered"))
    return "An account with that email already exists. Sign in instead.";
  if (lower.includes("password should be") || lower.includes("password is too short"))
    return "Use at least 8 characters for the password.";
  if (lower.includes("unable to validate email") || lower.includes("invalid email"))
    return "That email address does not look right.";
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "Too many attempts. Wait a minute and try again.";
  if (lower.includes("sending recovery email") || lower.includes("error sending"))
    return "The reset email could not be sent — this project's mail service is not configured, or it is rate limited. Try again later, or change the password from Settings on a device that is still signed in.";
  if (lower.includes("same password") || lower.includes("different from the old"))
    return "Choose a password you have not used here before.";
  if (lower.includes("auth session missing") || lower.includes("session missing") || lower.includes("not authenticated"))
    return "That link has expired. Request a new reset email and open it straight away.";
  if (lower.includes("should be at least") || lower.includes("password should contain"))
    return "Use at least 8 characters for the password.";
  if (lower.includes("expired"))
    return "That link has expired. Request a new reset email and open it straight away.";
  if (lower.includes("failed to fetch") || lower.includes("networkerror") || lower.includes("load failed"))
    return "The server could not be reached. Check your connection and try again.";
  return message || "Something went wrong. Try again.";
}
