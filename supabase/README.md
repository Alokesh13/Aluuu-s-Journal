# The Supabase side of the journal

Accounts and journals live in one Supabase project. The browser only ever holds
the **publishable** key, so row level security is the whole authorisation story:
a signed-in trader can read and write their own row and nothing else.

| | |
| --- | --- |
| Project | `nekdpcxilodymiqzzhap` (eu-west-1) |
| Table | `public.journals` — `user_id uuid` → `auth.users`, `data jsonb`, `updated_at timestamptz` |
| Policies | read / insert / update / delete, `authenticated` only, all `auth.uid() = user_id` |
| `anon` | no policies, no grants: it cannot even see the table |
| Sign-in | email + password, signups open, auto-confirm on (so a new account works at once) |
| Password reset | emailed one-use link, valid for an hour |

The migration in `migrations/` is what is applied to the project. Re-running it
is safe: every statement is `if not exists` / `create or replace` / `drop …
if exists`.

## How the app uses it

    sign up    auth.signUp({ email, password, options: { data: { name } } })
    sign in    auth.signInWithPassword({ email, password })
    read       from("journals").select("data, updated_at").eq("user_id", id).maybeSingle()
    write      from("journals").upsert({ user_id, data }, { onConflict: "user_id" })

`data` is the whole document: `{ workspace, prefs, savedAt }`. The session is
kept under `fillbook.auth.cloud` so the app's own hash routes are never read by
the client (`detectSessionInUrl: false`).

## Configuration

`src/lib/cloud-config.ts` defaults to the project above, so a plain `npm run
build` is already connected. Override at build time to point somewhere else:

    VITE_SUPABASE_URL=https://<project>.supabase.co
    VITE_SUPABASE_ANON_KEY=<publishable key>

With both empty (`VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY=`), the client is
never created and the app falls back to accounts in the browser — the sign-in
screen and Settings say so instead of pretending a sync is happening.

The **service role** key must never be built into the app. It bypasses RLS.

## Two things that are configured on Supabase's side, not in this repo

- **The reset link's destination has to be allowed.** Auth → URL configuration
  holds the site URL and the redirect allow list. A reset link to a domain that
  is not on that list is quietly refused.
- **Reset emails depend on a mail service.** Without your own SMTP server the
  project uses the shared one, which is limited to a few messages an hour and
  will only deliver to addresses the project itself can verify. A password
  change from Settings → Account is the reliable path: it re-checks the current
  password and needs no email.
