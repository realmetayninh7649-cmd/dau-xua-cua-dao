CREATE TABLE IF NOT EXISTS gdd_private_person_cases (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL, secular_name TEXT NOT NULL DEFAULT '', rank TEXT NOT NULL DEFAULT '', birth TEXT NOT NULL DEFAULT '', death TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','research','reviewed')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS gdd_private_person_name ON gdd_private_person_cases(name_key);
CREATE TABLE IF NOT EXISTS gdd_private_person_files (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES gdd_private_person_cases(id), sha256 TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, category TEXT NOT NULL DEFAULT 'unknown', transcription TEXT NOT NULL DEFAULT '', suggested_name TEXT NOT NULL DEFAULT '', ai_status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(case_id,sha256)
);
CREATE INDEX IF NOT EXISTS gdd_private_person_file_case ON gdd_private_person_files(case_id);

CREATE TABLE IF NOT EXISTS gdd_private_person_ocr (
 file_id TEXT PRIMARY KEY REFERENCES gdd_private_person_files(id),
 suggestions TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gdd_private_person_queue (
 file_id TEXT PRIMARY KEY REFERENCES gdd_private_person_files(id),
 state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','done','failed')),
 attempts INTEGER NOT NULL DEFAULT 0,
 next_at INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 last_error TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS gdd_private_person_queue_due ON gdd_private_person_queue(state,next_at);
CREATE TABLE IF NOT EXISTS gdd_private_person_queue_control (
 id INTEGER PRIMARY KEY CHECK(id=1), lease_until INTEGER NOT NULL DEFAULT 0,
 lease_token TEXT NOT NULL DEFAULT '', day TEXT NOT NULL DEFAULT '',
 used INTEGER NOT NULL DEFAULT 0, pause_until INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO gdd_private_person_queue_control(id) VALUES(1);
-- The administrator already requested reprocessing the original intake of 49 photos.
-- Seed only this specific existing intake; never re-read reviewed or edited items.
INSERT OR IGNORE INTO gdd_private_person_queue(file_id)
 SELECT f.id FROM gdd_private_person_files f JOIN gdd_private_person_cases c ON c.id=f.case_id
 WHERE substr(c.id,1,6)='7e7a89' AND c.name='Chờ phân loại · nhiều tư liệu · 2026-12-04 16:14 UTC · 7e7a89'
 AND f.ai_status='pending' AND f.category<>'portrait' AND f.mime IN ('image/jpeg','image/png','image/webp') AND f.size<=5242880;

-- Budget is local to this vault, NOT an account-wide billing guarantee.
CREATE TABLE IF NOT EXISTS gdd_private_person_ai_budget (
 day TEXT PRIMARY KEY, neurons INTEGER NOT NULL DEFAULT 0 CHECK(neurons>=0)
);
-- Reserve a conservative amount for any earlier calls with no recorded usage.
INSERT OR IGNORE INTO gdd_private_person_ai_budget(day,neurons)
 SELECT day,used*2400 FROM gdd_private_person_queue_control WHERE length(day)=10 AND used>0;

-- Administrative notification metadata only. No names or original images in push messages.
CREATE TABLE IF NOT EXISTS gdd_private_ocr_notice_state (
 id INTEGER PRIMARY KEY CHECK(id=1), phase TEXT NOT NULL DEFAULT '', signature TEXT NOT NULL DEFAULT '',
 lease_until INTEGER NOT NULL DEFAULT 0, lease_token TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO gdd_private_ocr_notice_state(id) VALUES(1);
CREATE TABLE IF NOT EXISTS gdd_private_ocr_notices (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gdd_private_ocr_push_key (
 id INTEGER PRIMARY KEY CHECK(id=1), public_key TEXT NOT NULL, private_jwk TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gdd_private_ocr_push_devices (
 endpoint TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS gdd_private_person_worker_health (id INTEGER PRIMARY KEY CHECK(id=1), last_start INTEGER NOT NULL DEFAULT 0, last_finish INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '');
INSERT OR IGNORE INTO gdd_private_person_worker_health(id) VALUES(1);

-- One-time repair of old invalid-format pauses; do not clear provider or budget errors.
CREATE TABLE IF NOT EXISTS gdd_private_person_repairs (id TEXT PRIMARY KEY);
UPDATE gdd_private_person_queue_control SET pause_until=0 WHERE id=1 AND NOT EXISTS (SELECT 1 FROM gdd_private_person_repairs WHERE id='ocr-format-v2') AND EXISTS (SELECT 1 FROM gdd_private_person_queue WHERE last_error IN ('ocr_invalid_format_original_safe','ocr_empty_original_safe') AND state='queued') AND NOT EXISTS (SELECT 1 FROM gdd_private_person_queue WHERE state='queued' AND last_error<>'' AND last_error NOT IN ('ocr_invalid_format_original_safe','ocr_empty_original_safe'));
UPDATE gdd_private_person_queue SET next_at=0 WHERE state='queued' AND last_error IN ('ocr_invalid_format_original_safe','ocr_empty_original_safe') AND NOT EXISTS (SELECT 1 FROM gdd_private_person_repairs WHERE id='ocr-format-v2');
INSERT OR IGNORE INTO gdd_private_person_repairs(id) VALUES('ocr-format-v2');

-- Human-confirmed fields and explicit linkage are separate from the original OCR and images.
CREATE TABLE IF NOT EXISTS gdd_private_person_review (
 file_id TEXT PRIMARY KEY REFERENCES gdd_private_person_files(id),
 fields_json TEXT NOT NULL,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gdd_private_person_public_link (
 file_id TEXT PRIMARY KEY REFERENCES gdd_private_person_files(id),
 person_id TEXT NOT NULL REFERENCES people(id),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS gdd_private_person_public_link_person ON gdd_private_person_public_link(person_id);

-- Push diagnostic history: one latest result per registered endpoint; no private OCR content.
CREATE TABLE IF NOT EXISTS gdd_private_ocr_push_delivery (
 endpoint TEXT PRIMARY KEY REFERENCES gdd_private_ocr_push_devices(endpoint),
 last_status INTEGER NOT NULL, last_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
