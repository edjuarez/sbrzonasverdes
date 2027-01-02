CREATE TABLE IF NOT EXISTS content_sections (
  id TEXT PRIMARY KEY,
  page_key TEXT NOT NULL,
  slot_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  object_key TEXT UNIQUE,
  image_alt TEXT,
  media_position TEXT NOT NULL DEFAULT 'left'
    CHECK (media_position IN ('left', 'right')),
  text_alignment TEXT NOT NULL DEFAULT 'left'
    CHECK (text_alignment IN ('left', 'center')),
  presentation TEXT NOT NULL DEFAULT 'plain'
    CHECK (presentation IN ('plain', 'surface')),
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_content_sections_page_slot_status_position
ON content_sections(page_key, slot_key, status, position);
