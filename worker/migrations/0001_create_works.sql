
CREATE TABLE works (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE work_media (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL,
  object_key TEXT NOT NULL,
  media_type TEXT NOT NULL
    CHECK (media_type IN ('image', 'video')),
  alt_text TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (work_id)
    REFERENCES works(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_works_status_position
ON works(status, position);

CREATE INDEX idx_work_media_work_position
ON work_media(work_id, position);
