CREATE TABLE IF NOT EXISTS gdd_private_bo_tu_ocr_pages (
page INTEGER PRIMARY KEY CHECK(page BETWEEN 2 AND 128), image_key TEXT NOT NULL, image_sha TEXT NOT NULL,
state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','done','review','failed')),
attempts INTEGER NOT NULL DEFAULT 0, lease_until INTEGER NOT NULL DEFAULT 0, lease_token TEXT NOT NULL DEFAULT '', next_at INTEGER NOT NULL DEFAULT 0,
row_count INTEGER NOT NULL DEFAULT 0, result_json TEXT NOT NULL DEFAULT '', last_error TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gdd_private_bo_tu_ocr_control (id INTEGER PRIMARY KEY CHECK(id=1),paused INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,lease_token TEXT NOT NULL DEFAULT '');
INSERT OR IGNORE INTO gdd_private_bo_tu_ocr_control(id) VALUES(1);
