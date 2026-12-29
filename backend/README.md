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

Anything that can answer those two verbs: a VPS, Fly.io, Railway, a Raspberry Pi,
a Cloudflare Worker with KV, a Vercel function with Postgres, S3 behind a lambda.
The reference server is meant to be read and replaced, not deployed as-is.

## Security, honestly

The token is compiled into the browser bundle, so it is not a secret from anyone
who can load the page. Protect the deployment itself — a private network,
Cloudflare Access, basic auth on the host — or rotate the token to lock a device
out. The server never sees a password: accounts and passwords stay in the browser,
and the backend only ever holds the journal document.
