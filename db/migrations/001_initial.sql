PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS replays (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('equal', 'diverged', 'invalid')),
  dataset_json TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_replays_created_at ON replays(created_at DESC);
