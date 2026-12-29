-- The live journal, one row per account.
-- `payload` holds the JSON document; when it is too big for a row (screenshots
-- are data URLs), `r2_key` points at the copy in R2 and `payload` stays NULL.
CREATE TABLE IF NOT EXISTS journals (
  user_id    TEXT PRIMARY KEY,
  payload    TEXT,
  r2_key     TEXT,
  saved_at   TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS journals_updated ON journals (updated_at);
