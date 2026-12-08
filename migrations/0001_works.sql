CREATE TABLE works (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  author TEXT NOT NULL,
  project TEXT NOT NULL CHECK (json_valid(project)),
  source_id TEXT REFERENCES works(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  delete_hash TEXT NOT NULL
);

CREATE INDEX works_listing ON works(created_at DESC, id DESC);
CREATE INDEX works_source ON works(source_id);
