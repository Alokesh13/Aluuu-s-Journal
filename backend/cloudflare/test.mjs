/**
 * The Worker's logic, exercised without deploying anything.
 *
 * D1 and R2 are stubbed with the parts of their API the Worker uses, so this
 * runs in plain Node with no network, no wrangler and no Cloudflare account:
 *
 *   node backend/cloudflare/test.mjs
 */

import worker from "./worker.mjs";

const results = [];
const check = (name, ok, extra = "") =>
  results.push(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? ` — ${extra}` : ""}`);

/* ------------------------------------------------------------------- D1 stub */

class FakeD1 {
  constructor() {
    this.rows = new Map();
  }
  prepare(sql) {
    const statement = sql.replace(/\s+/g, " ").trim();
    return {
      bind: (...args) => ({
        run: async () => {
          if (!/^INSERT INTO journals/i.test(statement)) throw new Error(`unexpected SQL: ${statement}`);
          const [user_id, second, third, fourth] = args;
          const isPayload = /VALUES \(\?1, \?2, NULL/i.test(statement);
          const previous = this.rows.get(user_id) ?? {};
          this.rows.set(user_id, {
            user_id,
            payload: isPayload ? second : null,
            r2_key: isPayload ? null : second,
            saved_at: isPayload ? third : third,
            updated_at: isPayload ? fourth : fourth,
          });
          void previous;
          return { success: true };
        },
        first: async () => {
          if (!/^SELECT payload, r2_key FROM journals/i.test(statement))
            throw new Error(`unexpected SQL: ${statement}`);
          const row = this.rows.get(args[0]);
          return row ? { payload: row.payload, r2_key: row.r2_key } : null;
        },
      }),
    };
  }
}

/* ------------------------------------------------------------------- R2 stub */

class FakeR2 {
  constructor() {
    this.objects = new Map();
    this.failPuts = false;
  }
  async put(key, body, options = {}) {
    if (this.failPuts) throw new Error("R2 is having a moment");
    this.objects.set(key, { body: String(body), options });
    return { key };
  }
  async get(key) {
    const found = this.objects.get(key);
    return found ? { body: found.body } : null;
  }
  async delete(key) {
    this.objects.delete(key);
  }
  async list({ prefix = "", limit = 1000 } = {}) {
    const objects = [...this.objects.keys()]
      .filter((key) => key.startsWith(prefix))
      .sort()
      .slice(0, limit)
      .map((key) => ({ key }));
    return { objects };
  }
  keys() {
    return [...this.objects.keys()];
  }
}

/* -------------------------------------------------------------------- helpers */

const env = (overrides = {}) => ({
  JOURNAL_TOKEN: "secret-token",
  DB: new FakeD1(),
  BUCKET: new FakeR2(),
  ...overrides,
});

const call = (url, init = {}, bindings = env()) =>
  worker.fetch(new Request(url, init), bindings);

const authHeaders = (user = "uabc123") => ({
  authorization: "Bearer secret-token",
  "x-journal-user": user,
});

const payload = (trades = []) =>
  JSON.stringify({
    workspace: { accounts: [], trades, journal: {}, readingList: [], checklist: [] },
    prefs: { theme: "light" },
    savedAt: "2026-12-29T10:00:00.000Z",
  });

/* ------------------------------------------------------------------ the tests */

{
  const bindings = env();
  const health = await call("https://journal.test/health", {}, bindings);
  const body = await health.json();
  check("health says both stores are bound", health.status === 200 && body.d1 && body.r2, JSON.stringify(body));
  check("an unknown path is a 404", (await call("https://journal.test/nope", {}, bindings)).status === 404);
  check("the root is a 404 too", (await call("https://journal.test/", {}, bindings)).status === 404);
}

{
  const bindings = env();
  const noToken = await call("https://journal.test/journal", {}, bindings);
  check("no token is refused", noToken.status === 401, String(noToken.status));
  const wrong = await call(
    "https://journal.test/journal",
    { headers: { authorization: "Bearer nope", "x-journal-user": "uabc123" } },
    bindings,
  );
  check("a wrong token is refused", wrong.status === 401, String(wrong.status));
  const noUser = await call(
    "https://journal.test/journal",
    { headers: { authorization: "Bearer secret-token" } },
    bindings,
  );
  check("a missing account id is refused", noUser.status === 400, String(noUser.status));
  const emptyToken = await call("https://journal.test/journal", { headers: authHeaders() }, env({ JOURNAL_TOKEN: "" }));
  check("an unconfigured secret refuses everything", emptyToken.status === 401, String(emptyToken.status));
}

{
  const bindings = env();
  const empty = await call("https://journal.test/journal", { headers: authHeaders() }, bindings);
  check("a new account reads as 204", empty.status === 204, String(empty.status));
  check("nothing was written on a miss", bindings.DB.rows.size === 0 && bindings.BUCKET.keys().length === 0);
}

{
  const bindings = env();
  const text = payload([{ id: "t1", symbol: "NQ" }]);
  const put = await call("https://journal.test/journal", { method: "PUT", headers: authHeaders(), body: text }, bindings);
  check("a save is accepted", put.status === 204, String(put.status));

  const row = bindings.DB.rows.get("uabc123");
  check("the journal is in D1", row?.payload === text, row ? `${String(row.payload).length} bytes` : "no row");
  check("the row records when it was saved", row?.saved_at === "2026-12-29T10:00:00.000Z", row?.saved_at);
  check("no R2 pointer is needed for a small journal", row?.r2_key === null, String(row?.r2_key));

  const read = await call("https://journal.test/journal", { headers: authHeaders() }, bindings);
  const back = await read.text();
  check("reading it back returns the same document", read.status === 200 && back === text, `${back.length} bytes`);
  check("it comes back as JSON", read.headers.get("content-type") === "application/json", read.headers.get("content-type"));
  check("it is never cached", read.headers.get("cache-control") === "no-store", read.headers.get("cache-control"));

  const snaps = bindings.BUCKET.keys();
  check("every save leaves a snapshot in R2", snaps.length === 1 && snaps[0].startsWith("journals/uabc123/"), snaps.join(" | "));

  const method = await call("https://journal.test/journal", { method: "DELETE", headers: authHeaders() }, bindings);
  check("other methods are refused", method.status === 405, String(method.status));

  // A browser asks before it sends the real request, and the headers it is
  // allowed to send are the ones the app uses.
  const preflight = await call("https://journal.test/journal", { method: "OPTIONS" }, bindings);
  check("a preflight is answered without a token", preflight.status === 204, String(preflight.status));
  check("it allows the app's origin", preflight.headers.get("access-control-allow-origin") === "*", preflight.headers.get("access-control-allow-origin"));
  check(
    "it allows the headers the app sends",
    /authorization/i.test(preflight.headers.get("access-control-allow-headers")) &&
      /x-journal-user/i.test(preflight.headers.get("access-control-allow-headers")),
    preflight.headers.get("access-control-allow-headers"),
  );
  check("it allows reading and writing", /GET/.test(preflight.headers.get("access-control-allow-methods")) && /PUT/.test(preflight.headers.get("access-control-allow-methods")), preflight.headers.get("access-control-allow-methods"));
  check("a normal answer carries the origin too", read.headers.get("access-control-allow-origin") === "*", read.headers.get("access-control-allow-origin"));
}

{
  const bindings = env();
  for (let i = 0; i < 14; i++) {
    await call(
      "https://journal.test/journal",
      { method: "PUT", headers: authHeaders(), body: payload([{ id: `t${i}` }]) },
      bindings,
    );
  }
  const snaps = bindings.BUCKET.keys().filter((key) => key !== "journals/uabc123/latest.json");
  check("old snapshots are pruned, ten are kept", snaps.length === 10, String(snaps.length));
  check("the newest snapshot is the newest save", /journals\/uabc123\//.test(snaps.at(-1)), snaps.at(-1));
}

{
  const bindings = env();
  // Bigger than a D1 row: the document belongs in R2, the row keeps the pointer.
  const big = payload([{ id: "t1", note: "x".repeat(950 * 1024) }]);
  const put = await call("https://journal.test/journal", { method: "PUT", headers: authHeaders(), body: big }, bindings);
  check("a journal too big for a row is still accepted", put.status === 204, String(put.status));

  const row = bindings.DB.rows.get("uabc123");
  check("the row holds an R2 key instead of the payload", row?.payload === null && row?.r2_key === "journals/uabc123/latest.json", String(row?.r2_key));
  check("the document is in R2", bindings.BUCKET.keys().includes("journals/uabc123/latest.json"), bindings.BUCKET.keys().join(" | "));

  const read = await call("https://journal.test/journal", { headers: authHeaders() }, bindings);
  check("reading it back goes through R2", read.status === 200 && (await read.text()) === big, String(read.status));

  // A smaller save afterwards puts the journal back in D1 and drops the pointer.
  const small = payload([{ id: "t1" }]);
  await call("https://journal.test/journal", { method: "PUT", headers: authHeaders(), body: small }, bindings);
  const after = bindings.DB.rows.get("uabc123");
  check("a later small save moves it back into D1", after?.payload === small && after?.r2_key === null, String(after?.r2_key));
}

{
  const bindings = env();
  const big = payload([{ id: "t1", note: "x".repeat(950 * 1024) }]);
  await call("https://journal.test/journal", { method: "PUT", headers: authHeaders(), body: big }, bindings);
  bindings.BUCKET.objects.delete("journals/uabc123/latest.json");
  const read = await call("https://journal.test/journal", { headers: authHeaders() }, bindings);
  check("a missing R2 object is reported, not faked", read.status === 502, String(read.status));
}

{
  const bindings = env();
  const refusal = await call(
    "https://journal.test/journal",
    { method: "PUT", headers: authHeaders(), body: "not json" },
    bindings,
  );
  check("a body that is not JSON is refused", refusal.status === 400, String(refusal.status));

  const empty = await call(
    "https://journal.test/journal",
    { method: "PUT", headers: authHeaders(), body: JSON.stringify({ prefs: {} }) },
    bindings,
  );
  check("a body with no journal is refused", empty.status === 400, String(empty.status));

  const huge = await call(
    "https://journal.test/journal",
    { method: "PUT", headers: authHeaders(), body: "x".repeat(8 * 1024 * 1024 + 10) },
    bindings,
  );
  check("something absurd is refused with 413", huge.status === 413, String(huge.status));
  check("nothing was stored by the refusals", bindings.DB.rows.size === 0, String(bindings.DB.rows.size));
}

{
  const bindings = env();
  await call(
    "https://journal.test/journal",
    { method: "PUT", headers: authHeaders("../../etc/passwd"), body: payload() },
    bindings,
  );
  const keys = bindings.BUCKET.keys();
  check("a crafted account id cannot escape its prefix", keys.every((key) => key.startsWith("journals/") && !key.includes("..")), keys.join(" | "));
  check("it is reduced to plain characters", [...bindings.DB.rows.keys()].every((id) => /^[A-Za-z0-9_-]+$/.test(id)), [...bindings.DB.rows.keys()].join(","));
}

{
  const bindings = env();
  bindings.BUCKET.failPuts = true;
  const put = await call("https://journal.test/journal", { method: "PUT", headers: authHeaders(), body: payload() }, bindings);
  check("a failing snapshot does not lose the save", put.status === 204, String(put.status));
  check("the journal is still in D1", bindings.DB.rows.get("uabc123")?.payload === payload(), "");
}

{
  const bindings = env();
  await call("https://journal.test/journal", { method: "PUT", headers: authHeaders("uone"), body: payload() }, bindings);
  await call("https://journal.test/journal", { method: "PUT", headers: authHeaders("utwo"), body: payload([{ id: "t2" }]) }, bindings);
  const one = await (await call("https://journal.test/journal", { headers: authHeaders("uone") }, bindings)).text();
  const two = await (await call("https://journal.test/journal", { headers: authHeaders("utwo") }, bindings)).text();
  check("two accounts do not see each other's journal", one !== two && one.includes('"trades":[]'), "");
  check("each account has its own snapshot prefix", bindings.BUCKET.keys().filter((k) => k.includes("utwo")).length === 1, "");
}

console.log(results.join("\n"));
const failed = results.filter((line) => line.startsWith("FAIL")).length;
console.log(`\n${results.length} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
