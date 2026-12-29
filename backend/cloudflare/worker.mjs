/**
 * The journal backend on Cloudflare: D1 for the journal, R2 for the volume.
 *
 * It speaks exactly the contract in ../README.md, so the app needs no changes —
 * set VITE_BACKEND_URL to this Worker's URL and VITE_BACKEND_TOKEN to the secret
 * below, and the journal is kept here as well as in the browser.
 *
 * How the two stores divide the work
 *
 *   D1  journals        the live document, one row per account, plus when it was
 *                       last written. Small reads, quick GETs.
 *   R2  journals/<id>/<timestamp>.json
 *                       a snapshot of every save, newest ten kept. This is the
 *                       undo history: a bad afternoon can be rolled back by hand.
 *   R2  journals/<id>/latest.json
 *                       only used when the document is too big for a D1 row
 *                       (screenshots are data URLs, so this happens). The row
 *                       then holds the key instead of the payload.
 *
 * Nothing here ever sees a password: accounts and passwords stay in the browser,
 * and the Worker only ever holds the journal document.
 */

const MAX_BYTES = 8 * 1024 * 1024;
/** D1's row limit is 1 MB; leave room for the row's other columns. */
const D1_LIMIT = 900 * 1024;
/** Snapshots kept per account before the oldest are removed. */
const SNAPSHOTS = 10;

/**
 * The app is served from somewhere else (localhost in development, whatever
 * host you deploy to), so every answer carries the headers a browser preflight
 * asks for. The token travels in an Authorization header, never a cookie.
 */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, x-journal-user",
  "access-control-max-age": "86400",
};

const withCors = (response) => {
  for (const [name, value] of Object.entries(CORS)) response.headers.set(name, value);
  return response;
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** Ids come from the app, but never trust a header with a path in it. */
const safeId = (raw) => raw.trim().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);

/** Timestamp first, so the keys sort into save order; a suffix keeps two saves in the same millisecond apart. */
const snapshotKey = (id, at) =>
  `journals/${id}/${at.replace(/[:.]/g, "-")}-${crypto.randomUUID().slice(0, 8)}.json`;
const latestKey = (id) => `journals/${id}/latest.json`;

async function prune(env, id) {
  const listed = await env.BUCKET.list({ prefix: `journals/${id}/`, limit: 1000 });
  const snaps = listed.objects
    .map((o) => o.key)
    .filter((key) => key.endsWith(".json") && key !== latestKey(id))
    .sort();
  const extra = snaps.slice(0, Math.max(0, snaps.length - SNAPSHOTS));
  for (const key of extra) await env.BUCKET.delete(key);
  return extra.length;
}

async function readJournal(env, id) {
  const row = await env.DB.prepare(
    "SELECT payload, r2_key FROM journals WHERE user_id = ?1",
  )
    .bind(id)
    .first();
  if (!row) return new Response(null, { status: 204 });
  if (row.r2_key) {
    const object = await env.BUCKET.get(row.r2_key);
    if (!object) return json({ error: "the stored document is missing from R2" }, 502);
    return new Response(object.body, {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  return new Response(row.payload ?? null, {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function writeJournal(env, id, text, savedAt) {
  const now = new Date().toISOString();

  // The snapshot is a convenience: a failure here must not lose the save.
  try {
    await env.BUCKET.put(snapshotKey(id, now), text, {
      httpMetadata: { contentType: "application/json" },
    });
  } catch {
    // The live copy below is what matters.
  }

  if (text.length <= D1_LIMIT) {
    await env.DB.prepare(
      `INSERT INTO journals (user_id, payload, r2_key, saved_at, updated_at)
       VALUES (?1, ?2, NULL, ?3, ?4)
       ON CONFLICT(user_id) DO UPDATE SET
         payload = excluded.payload,
         r2_key = NULL,
         saved_at = excluded.saved_at,
         updated_at = excluded.updated_at`,
    )
      .bind(id, text, savedAt, now)
      .run();
  } else {
    // Too big for a row: keep the document in R2 and the key in D1.
    const key = latestKey(id);
    await env.BUCKET.put(key, text, { httpMetadata: { contentType: "application/json" } });
    await env.DB.prepare(
      `INSERT INTO journals (user_id, payload, r2_key, saved_at, updated_at)
       VALUES (?1, NULL, ?2, ?3, ?4)
       ON CONFLICT(user_id) DO UPDATE SET
         payload = NULL,
         r2_key = excluded.r2_key,
         saved_at = excluded.saved_at,
         updated_at = excluded.updated_at`,
    )
      .bind(id, key, savedAt, now)
      .run();
  }

  try {
    await prune(env, id);
  } catch {
    // Pruning is housekeeping; the save has already landed.
  }
}

export default {
  async fetch(request, env) {
    // A preflight is answered before any token is looked at.
    if (request.method === "OPTIONS") return withCors(new Response(null, { status: 204 }));

    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return withCors(json({ ok: true, d1: Boolean(env.DB), r2: Boolean(env.BUCKET) }));
    }
    if (url.pathname !== "/journal") return withCors(json({ error: "not found" }, 404));

    const expected = `Bearer ${env.JOURNAL_TOKEN ?? ""}`;
    if (!env.JOURNAL_TOKEN || request.headers.get("authorization") !== expected) {
      return withCors(json({ error: "unauthorized" }, 401));
    }

    const id = safeId(request.headers.get("x-journal-user") ?? "");
    if (!id) return withCors(json({ error: "missing or unusable X-Journal-User" }, 400));

    if (request.method === "GET") return withCors(await readJournal(env, id));

    if (request.method === "PUT") {
      const text = await request.text();
      if (!text) return withCors(json({ error: "nothing to keep" }, 400));
      if (text.length > MAX_BYTES) return withCors(json({ error: "that journal is too large to store" }, 413));

      let body;
      try {
        body = JSON.parse(text);
      } catch {
        return withCors(json({ error: "body should be JSON" }, 400));
      }
      if (!body || typeof body !== "object" || !body.workspace) {
        return withCors(json({ error: "nothing to keep" }, 400));
      }

      const savedAt = typeof body.savedAt === "string" ? body.savedAt : new Date().toISOString();
      await writeJournal(env, id, text, savedAt);
      return withCors(new Response(null, { status: 204 }));
    }

    return withCors(json({ error: "method not allowed" }, 405));
  },
};
