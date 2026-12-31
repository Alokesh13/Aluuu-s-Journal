/**
 * Where the journal's cloud lives.
 *
 * The publishable key is *designed* to be public: it ships inside every browser
 * bundle and only grants what row-level security allows, which here is "a signed
 * in user may read and write their own row, and nothing else". The service role
 * key is the opposite — it bypasses RLS — and must never appear in this file,
 * in any commit, or in any client bundle.
 *
 * Both values can be overridden at build time (`VITE_SUPABASE_URL`,
 * `VITE_SUPABASE_ANON_KEY`) so the same code can point at another project.
 */

type Env = Record<string, string | undefined>;

const env: Env = ((import.meta as unknown as { env?: Env }).env ?? {}) as Env;

const FALLBACK_URL = "https://nekdpcxilodymiqzzhap.supabase.co";
const FALLBACK_KEY = "sb_publishable_8XZYEPKU3NC5t-1PPJzvaw_jtJMfGxY";

export const SUPABASE_URL = (env.VITE_SUPABASE_URL ?? FALLBACK_URL).trim().replace(/\/+$/, "");
export const SUPABASE_KEY = (env.VITE_SUPABASE_ANON_KEY ?? FALLBACK_KEY).trim();

/** Cloud sign-in is only offered when both halves look usable. */
export const cloudConfigured = /^https?:\/\//.test(SUPABASE_URL) && SUPABASE_KEY.length > 20;
