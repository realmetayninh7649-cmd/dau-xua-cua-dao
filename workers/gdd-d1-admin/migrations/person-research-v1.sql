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
