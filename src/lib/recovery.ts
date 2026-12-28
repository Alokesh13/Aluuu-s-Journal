/**
 * Password reset links arrive with Supabase's tokens in the fragment
 * (`#access_token=…&type=recovery`) — the same part of the address the app uses
 * for routing. So this module, imported before the router, lifts those tokens
 * into sessionStorage and rewrites the address to `#/reset-password`.
 *
 * Without this the router would read `#access_token=…` as an unknown path and
 * quietly send the trader to the dashboard with the tokens still in the URL.
 */

export interface RecoveryTicket {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  error?: string;
}

const KEY = "fillbook.auth.recovery";
/** Set while a reset link is in progress, so a reload does not lose the proof. */
const ACTIVE_KEY = "fillbook.auth.recoveryActive";
const TARGET = "/reset-password";

/** Our own routes start with `/`; a Supabase fragment never does. */
function fragmentParams(): URLSearchParams | null {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw || raw.startsWith("/")) return null;
  const params = new URLSearchParams(raw);
  const looksLikeAuth =
    params.has("type") || params.has("access_token") || params.has("refresh_token") || params.has("error");
  return looksLikeAuth ? params : null;
}

function lift() {
  let fragment: URLSearchParams | null = null;
  let query: URLSearchParams | null = null;
  try {
    fragment = fragmentParams();
    query = new URLSearchParams(window.location.search);
  } catch {
    return;
  }
  const code = query?.get("code") ?? null;
  if (!fragment && !code) return;

  const type = fragment?.get("type") ?? (code ? "recovery" : null);
  const hasToken = fragment?.has("access_token") ?? false;
  // Invite and magic-link emails also carry tokens; only recovery belongs here.
  if (type !== "recovery" && !hasToken) return;

  const ticket: RecoveryTicket = {
    accessToken: fragment?.get("access_token") ?? undefined,
    refreshToken: fragment?.get("refresh_token") ?? undefined,
    code: code ?? undefined,
    error: fragment?.get("error_description") ?? query?.get("error_description") ?? undefined,
  };

  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(ticket));
  } catch {
    // Storage blocked: the reset screen will say the link could not be read.
  }

  try {
    window.history.replaceState(null, "", `#${TARGET}`);
  } catch {
    window.location.hash = TARGET;
  }
}

lift();

/** Reads the ticket once. A link must not be replayable after it is used. */
export function takeRecoveryTicket(): RecoveryTicket | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY);
    return JSON.parse(raw) as RecoveryTicket;
  } catch {
    return null;
  }
}

/**
 * A reset that survived the ticket being read. Kept per tab: the proof was the
 * emailed link opened here, and it should not outlive this tab session.
 */
export function markRecoveryActive() {
  try {
    window.sessionStorage.setItem(ACTIVE_KEY, "1");
  } catch {
    // Storage blocked: the reset simply has to be finished in one go.
  }
}

export function recoveryActive(): boolean {
  try {
    return window.sessionStorage.getItem(ACTIVE_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearRecoveryActive() {
  try {
    window.sessionStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Nothing to clear.
  }
}
