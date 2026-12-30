# The journal's backend

The journal ships with **no server**. Accounts, trades, notes and screenshots live
in the browser's local storage, the password is a PBKDF2 hash that never leaves
the device, and a one-time **recovery code** (shown at sign-up, re-issuable from
Settings → Account) is the way back in if the password is forgotten.

If you want the same journal on more than one device, run a small server and tell
the app about it at build time.

## The contract

Two calls, one JSON document per account. That is the whole thing.

```
GET {BASE}/journal
    Authorization: Bearer <VITE_BACKEND_TOKEN>
    X-Journal-User: <account id>

    200 { "workspace": {...}, "prefs": {...}, "savedAt": "2026-12-29T10:00:00.000Z" }
    204 when this account has nothing stored yet

PUT {BASE}/journal
    same headers, body { "workspace": {...}, "prefs": {...}, "savedAt": "..." }
    204 on success
```

* `workspace` is opaque to the server: accounts, trades, journal entries, reading
  list and checklist.
* The **account id** is derived from the account's email by the app
  (`sha256("journal:" + email)`), so signing in with the same email on another
  device asks for the same document.
* Any failure — a 401, a 500, no network — is shown in Settings as *"Not saved"*
  and the local copy keeps working. Nothing is lost.

## Supabase for the table

[`supabase/schema.sql`](./supabase/schema.sql) creates a `journals` table — one
row per account, the journal as a `jsonb` document — and the policies that guard
it. The app talks to it over Supabase's REST API, so there is no SDK in the bundle
and no Supabase Auth involved: accounts and passwords stay in the browser, as they
do with every other backend here.

```sh
# 1. create a project, then paste schema.sql into the SQL editor
# 2. replace REPLACE-WITH-YOUR-TOKEN in that file with a long random string first
npm run build   # with these set:
#   VITE_SUPABASE_URL=https://<project>.supabase.co
#   VITE_SUPABASE_ANON_KEY=<the publishable / anon key>
#   VITE_BACKEND_TOKEN=<the same string as the policy>
```

What the app sends, so you can check it in the Supabase logs:

```
GET  {url}/rest/v1/journals?user_id=eq.<id>&select=payload,saved_at&limit=1
POST {url}/rest/v1/journals?on_conflict=user_id
     Prefer: resolution=merge-duplicates,return=minimal
     [{ user_id, payload: { workspace, prefs, savedAt }, saved_at, updated_at }]
```

`user_id` is the id derived from the email, so the same account finds the same row
on another device; `on_conflict=user_id` turns the write into an upsert. An
optional `VITE_SUPABASE_TABLE` points at a table with another name.

**About the token.** PostgREST can read the request headers, so the policy checks
`x-journal-token` against the string in `journal_token_ok()`. That is a door with a
shared key: anyone who can load the app can read that string from the bundle, open
the same REST endpoint and read every row. It is a gate against a stranger who
finds the URL, not a defence against a determined visitor. If you need more, put
Supabase Auth in front and swap the policy for `auth.uid()` — the app's local
accounts would have to become Supabase accounts for that, which is a different
architecture.

## Cloudflare Workers, D1 and R2

[`cloudflare/`](./cloudflare) is the deployment this project is built for: a
Worker that keeps the journal in **D1** and the volume in **R2**.

| Store | What lives there | Why |
| --- | --- | --- |
| D1 `journals` | one row per account: the journal JSON, when it was saved | small, indexed reads on every sign-in |
| R2 `journals/<id>/<timestamp>-<random>.json` | a snapshot of **every** save, newest ten kept | an undo history you can restore by hand |
| R2 `journals/<id>/latest.json` | the journal itself, when it is too big for a D1 row | screenshots are data URLs, so this happens |

A D1 row tops out around 1 MB, so anything over 900 KB is written to R2 and the
row keeps the key instead; reading back follows the pointer. A failed snapshot
never costs you the save — the live copy lands first.

```sh
npx wrangler d1 create aluuu-journal
# put the printed database_id into backend/cloudflare/wrangler.toml
npx wrangler d1 execute aluuu-journal --remote --file backend/cloudflare/schema.sql
npx wrangler r2 bucket create aluuu-journal
npx wrangler secret put JOURNAL_TOKEN          # a long random string
npx wrangler deploy
```

```sh
VITE_BACKEND_URL=https://aluuu-journal.<you>.workers.dev \
VITE_BACKEND_TOKEN="<the same string>" \
npm run build
```

`GET /health` on the Worker says whether both bindings are wired up. The Worker's
logic is covered by `node backend/cloudflare/test.mjs` (41 checks: auth, CORS,
204 on a miss, D1 writes, the R2 spill, snapshot pruning, refusals, id
sanitising), which runs in plain Node 20+ against in-memory D1 and R2 stubs — no
account, no network, no wrangler.

Run-time rules, so nothing surprises you:

* **8 MB** maximum document, refused with a 413.
* Over **900 KB** the document lives in R2 and D1 keeps the key.
* The newest **ten** snapshots per account are kept; older ones are deleted as
  each save lands. A failed snapshot never fails the save.
* Every answer carries CORS headers, and `OPTIONS` is answered before the token
  is checked, so the app works from its own origin.

To roll a journal back by hand, pull a snapshot and put it back:

```sh
npx wrangler r2 object get aluuu-journal/journals/<id>/<snapshot>.json --file old.json
curl -X PUT "$WORKER/journal" -H "Authorization: Bearer $TOKEN" \
  -H "X-Journal-User: <id>" --data-binary @old.json
```

## A reference server

[`server.mjs`](./server.mjs) implements exactly that, with no dependencies
(Node 18+), storing one JSON file per account.

```sh
JOURNAL_TOKEN="a-long-random-string" JOURNAL_DIR=./journals PORT=8787 node backend/server.mjs
```

```sh
VITE_BACKEND_URL=http://localhost:8787 \
VITE_BACKEND_TOKEN="a-long-random-string" \
npm run build
```

Without those two variables the build stays local-only, which is the default and
is what the public site describes.

## Where it can live

Supabase (above), Cloudflare (above), a VPS, Fly.io, Railway, a Raspberry Pi, a
Vercel function with Postgres, S3 behind a lambda. The plain Node server is meant
to be read and replaced, not deployed as-is.

Only one is used at a time. `VITE_BACKEND_URL` wins; without it,
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` select Supabase; without either,
the journal stays in the browser and no request is ever made.

## Security, honestly

The token is compiled into the browser bundle, so it is not a secret from anyone
who can load the page. Protect the deployment itself — a private network,
Cloudflare Access, basic auth on the host — or rotate the token to lock a device
out. The server never sees a password: accounts and passwords stay in the browser,
and the backend only ever holds the journal document.
