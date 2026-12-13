-- Cholen Cha Khai (চলেন চা খাই) — Cloudflare D1 (SQLite) Schema

CREATE TABLE IF NOT EXISTS tea_stalls (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  district TEXT NOT NULL,
  upazila TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  tea_price INTEGER,
  tea_types TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  tea_stall_id TEXT NOT NULL REFERENCES tea_stalls(id) ON DELETE CASCADE,
  taste_rating INTEGER NOT NULL,
  price_rating INTEGER NOT NULL,
  environment_rating INTEGER NOT NULL,
  cleanliness_rating INTEGER NOT NULL,
  service_rating INTEGER NOT NULL,
  overall_rating REAL NOT NULL,
  review_text TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY,
  tea_stall_id TEXT NOT NULL REFERENCES tea_stalls(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  tea_stall_id TEXT NOT NULL REFERENCES tea_stalls(id) ON DELETE CASCADE,
  report_reason TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contributions (
  id TEXT PRIMARY KEY,
  tea_stall_id TEXT NOT NULL REFERENCES tea_stalls(id) ON DELETE CASCADE,
  submission_status TEXT NOT NULL DEFAULT 'pending',
  submitted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limit_events (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  actor_hash TEXT NOT NULL,
  target_id TEXT,
  content_hash TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_d1_stalls_status ON tea_stalls(status);
CREATE INDEX IF NOT EXISTS idx_d1_stalls_district ON tea_stalls(district);
CREATE INDEX IF NOT EXISTS idx_d1_stalls_lat_lng ON tea_stalls(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_d1_reviews_stall ON reviews(tea_stall_id, created_at);
CREATE INDEX IF NOT EXISTS idx_d1_photos_stall ON photos(tea_stall_id);
CREATE INDEX IF NOT EXISTS idx_d1_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_d1_rate_limit_lookup ON rate_limit_events(action, actor_hash, created_at);
