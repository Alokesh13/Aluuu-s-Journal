/**
 * A reference backend for Aluuu's Journal.
 *
 * The app is entirely local by default. Point it at this (or anything else that
 * speaks the same two calls) and the journal is also kept here, one JSON file per
 * account, so the same account opens on another device.
 *
 *   GET /journal   Authorization: Bearer <token>   X-Journal-User: <id>
 *        → 200 { workspace, prefs, savedAt }  ·  204 when there is nothing yet
 *   PUT /journal   same headers, body { workspace, prefs, savedAt }
 *        → 204
 *
 * Run it:
 *
 *   JOURNAL_TOKEN="a-long-random-string" JOURNAL_DIR=./journals node backend/server.mjs
 *
 * Then build the app with:
 *
 *   VITE_BACKEND_URL=http://localhost:8787 VITE_BACKEND_TOKEN="a-long-random-string" npm run build
 *
 * Notes:
 *  - node:http only. No dependencies, no build step, Node 18+.
 *  - The token ships inside the browser bundle, so it is not a secret from
 *    whoever can load the page. Put this server behind your own access control
 *    (a private network, Cloudflare Access, a password on the host) or rotate the
 *    token when you need to lock a device out.
 *  - The account id is derived from the account's email by the app, so it is
 *    stable across devices. Two people using your deployment share the token but
 *    keep separate files.
 */

import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT ?? 8787);
const TOKEN = process.env.JOURNAL_TOKEN ?? "";
const DIR = process.env.JOURNAL_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "journals");
const MAX_BYTES = 8 * 1024 * 1024;

if (!TOKEN) {
  console.error("Set JOURNAL_TOKEN before starting: it is the only thing protecting the journal.");
  process.exit(1);
}

await mkdir(DIR, { recursive: true });

const fileFor = (user) => join(DIR, `${user.replace(/[^A-Za-z0-9_-]/g, "")}.json`);

/**
 * The app is served from a different origin (localhost in development, whatever
 * host it is built for), so every answer carries the headers a browser preflight
 * asks for. The token travels in an Authorization header, never a cookie.
 */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, x-journal-user",
  "access-control-max-age": "86400",
};

const send = (res, status, body) => {
  if (body === undefined) {
    res.writeHead(status, CORS).end();
    return;
  }
  const payload = JSON.stringify(body);
  res.writeHead(status, { ...CORS, "content-type": "application/json", "content-length": Buffer.byteLength(payload) });
  res.end(payload);
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  // A preflight is answered before any token is looked at.
  if (req.method === "OPTIONS") return send(res, 204);

  // Anything else the app asks for is a mistake worth seeing out loud.
  if (url.pathname !== "/journal") return send(res, 404, { error: "not found" });

  if ((req.headers.authorization ?? "") !== `Bearer ${TOKEN}`) return send(res, 401, { error: "unauthorized" });
  const user = String(req.headers["x-journal-user"] ?? "").trim();
  if (!user) return send(res, 400, { error: "missing X-Journal-User" });

  const file = fileFor(user);

  if (req.method === "GET") {
    try {
      return send(res, 200, JSON.parse(await readFile(file, "utf8")));
    } catch {
      return send(res, 204);
    }
  }

  if (req.method === "PUT") {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: "body should be JSON" });
    }
    if (!body || typeof body !== "object" || !body.workspace) return send(res, 400, { error: "nothing to keep" });
    await writeFile(file, JSON.stringify(body), "utf8");
    return send(res, 204);
  }

  return send(res, 405, { error: "method not allowed" });
});

server.listen(PORT, () => console.log(`journal backend on http://localhost:${PORT} keeping files in ${DIR}`));
