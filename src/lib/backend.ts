/**
 * Where the journal is kept besides this browser.
 *
 * The app ships with no server of its own and works entirely from local storage.
 * If you run one and point `VITE_BACKEND_URL` at it, the journal is also kept
 * there, one document per account, so the same account opens the same journal
 * on another device.
 *
 * Two shapes are supported, and the first one configured wins:
 *
 *  1. **A plain HTTP backend** (`VITE_BACKEND_URL`) — the two calls below. The
 *     Cloudflare Worker in `backend/cloudflare` and the Node server in
 *     `backend/server.mjs` both speak it.
 *  2. **Supabase** (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`) — the same
 *     document in a Postgres table, one row per account, through the REST API
 *     that Supabase exposes. No Supabase Auth is involved: accounts stay in this
 *     browser, so the row is found by account id and the table's policy checks a
 *     shared `X-Journal-Token` header (`backend/supabase/schema.sql`).
 *
 * The plain-HTTP contract is deliberately tiny — two calls, one JSON document:
 *
 *   GET  {BASE}/journal
 *        Authorization: Bearer <VITE_BACKEND_TOKEN>
 *        X-Journal-User: <account id>
 *      → 200 { workspace, prefs, savedAt }
 *      → 204 when this account has nothing stored yet
 *
 *   PUT  {BASE}/journal
 *        same headers, body { workspace, prefs, savedAt }
 *      → 200 or 204 on success
 *
 * Anything else (a network failure, a 401, a body that is not JSON) is reported
 * as a sync status rather than thrown at the trader: the copy in this browser is
 * always what the screen shows.
 */

type Env = Record<string, string | undefined>;
const env: Env = ((import.meta as unknown as { env?: Env }).env ?? {}) as Env;

export const BACKEND_URL = (env.VITE_BACKEND_URL ?? "").trim().replace(/\/+$/, "");
export const BACKEND_TOKEN = (env.VITE_BACKEND_TOKEN ?? "").trim();

const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const SUPABASE_KEY = (env.VITE_SUPABASE_ANON_KEY ?? "").trim();
/** The table the journal lives in. Overridable for a shared project. */
const SUPABASE_TABLE = (env.VITE_SUPABASE_TABLE ?? "").trim() || "journals";

export type BackendKind = "rest" | "supabase" | "none";

/** A plain HTTP backend wins, then Supabase, then this browser alone. */
export const backendKind: BackendKind = /^https?:\/\//.test(BACKEND_URL)
  ? "rest"
  : /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 20
    ? "supabase"
    : "none";

/** Sync is offered only when there is somewhere to sync to. */
export const backendConfigured = backendKind !== "none";

/** What to call it in the interface. */
export const backendName = backendKind === "supabase" ? "Supabase" : backendKind === "rest" ? "your backend" : "this browser";

/** What one document holds: the whole journal plus the prefs that go with it. */
export interface JournalPayload {
  workspace: unknown;
  prefs: unknown;
  savedAt: string;
}

export interface RemoteJournal {
  payload: JournalPayload | null;
  updatedAt: string | null;
}

const headers = (userId: string): Record<string, string> => ({
  "Content-Type": "application/json",
  "X-Journal-User": userId,
  ...(BACKEND_TOKEN ? { Authorization: `Bearer ${BACKEND_TOKEN}` } : {}),
});

/**
 * Supabase needs the publishable key twice: once as `apikey`, once as the bearer
 * token. The shared token rides along so the table's policy can check it.
 */
const supabaseHeaders = (): Record<string, string> => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  ...(BACKEND_TOKEN ? { "X-Journal-Token": BACKEND_TOKEN } : {}),
});

const rowsUrl = (userId: string, select: string) =>
  `${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?user_id=eq.${encodeURIComponent(userId)}&select=${select}&limit=1`;

/** Turns a failed call into something a trader can read. */
export function explainBackendError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/401|403/.test(message))
    return backendKind === "supabase"
      ? "Supabase refused the request — check the anon key and the token in the journals policy."
      : "The backend refused the request — check VITE_BACKEND_TOKEN.";
  if (/404/.test(message))
    return backendKind === "supabase"
      ? `Supabase has no "${SUPABASE_TABLE}" table at that address. Run backend/supabase/schema.sql first.`
      : "The backend has no /journal endpoint at that address.";
  if (/Failed to fetch|NetworkError|load failed/i.test(message))
    return "The backend could not be reached. Your edits are saved in this browser.";
  return message || "The backend did not answer.";
}

/** The journal this account left on the backend, if there is one. */
export async function pullJournal(userId: string): Promise<RemoteJournal> {
  if (backendKind === "none") return { payload: null, updatedAt: null };

  if (backendKind === "supabase") {
    const response = await fetch(rowsUrl(userId, "payload,saved_at"), {
      headers: supabaseHeaders(),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`GET ${SUPABASE_TABLE} failed: ${response.status}`);
    const rows = (await response.json()) as { payload?: Partial<JournalPayload> | null; saved_at?: string }[];
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row?.payload?.workspace) return { payload: null, updatedAt: row?.saved_at ?? null };
    return {
      payload: {
        workspace: row.payload.workspace,
        prefs: row.payload.prefs,
        savedAt: row.payload.savedAt ?? row.saved_at ?? "",
      },
      updatedAt: row.saved_at ?? null,
    };
  }

  const response = await fetch(`${BACKEND_URL}/journal`, {
    method: "GET",
    headers: headers(userId),
    cache: "no-store",
  });
  if (response.status === 204) return { payload: null, updatedAt: null };
  if (!response.ok) throw new Error(`GET journal failed: ${response.status}`);
  const body = (await response.json()) as Partial<JournalPayload> | null;
  if (!body || typeof body !== "object") return { payload: null, updatedAt: null };
  return {
    payload: body.workspace ? { workspace: body.workspace, prefs: body.prefs, savedAt: body.savedAt ?? "" } : null,
    updatedAt: typeof body.savedAt === "string" ? body.savedAt : null,
  };
}

/** Stores the journal, and says when it landed. */
export async function pushJournal(userId: string, payload: JournalPayload): Promise<string | null> {
  if (backendKind === "none") return null;

  if (backendKind === "supabase") {
    const now = new Date().toISOString();
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${SUPABASE_TABLE}?on_conflict=user_id`, {
      method: "POST",
      headers: {
        ...supabaseHeaders(),
        // One row per account: the second save of the day updates the first.
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify([
        {
          user_id: userId,
          payload: { workspace: payload.workspace, prefs: payload.prefs, savedAt: payload.savedAt },
          saved_at: payload.savedAt || now,
          updated_at: now,
        },
      ]),
    });
    if (!response.ok) throw new Error(`POST ${SUPABASE_TABLE} failed: ${response.status}`);
    return now;
  }

  const response = await fetch(`${BACKEND_URL}/journal`, {
    method: "PUT",
    headers: headers(userId),
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`PUT journal failed: ${response.status}`);
  return new Date().toISOString();
}
