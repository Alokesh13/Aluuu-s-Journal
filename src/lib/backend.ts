/**
 * Where the journal is kept besides this browser.
 *
 * The app ships with no server of its own and works entirely from local storage.
 * If you run one and point `VITE_BACKEND_URL` at it, the journal is also kept
 * there, one document per account, so the same account opens the same journal
 * on another device.
 *
 * The contract is deliberately tiny — two calls, one JSON document:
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

/** Sync is offered only when there is somewhere to sync to. */
export const backendConfigured = /^https?:\/\//.test(BACKEND_URL);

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

/** Turns a failed call into something a trader can read. */
export function explainBackendError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/401|403/.test(message)) return "The backend refused the request — check VITE_BACKEND_TOKEN.";
  if (/404/.test(message)) return "The backend has no /journal endpoint at that address.";
  if (/Failed to fetch|NetworkError|load failed/i.test(message))
    return "The backend could not be reached. Your edits are saved in this browser.";
  return message || "The backend did not answer.";
}

/** The journal this account left on the backend, if there is one. */
export async function pullJournal(userId: string): Promise<RemoteJournal> {
  if (!backendConfigured) return { payload: null, updatedAt: null };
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
  if (!backendConfigured) return null;
  const response = await fetch(`${BACKEND_URL}/journal`, {
    method: "PUT",
    headers: headers(userId),
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`PUT journal failed: ${response.status}`);
  return new Date().toISOString();
}
