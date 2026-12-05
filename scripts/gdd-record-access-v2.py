"""One atomic expansion of policy tables; keep the original policy rows as immutable backup.
No edits to archive records, identifiers, R2 objects or article text."""
import json, os, sqlite3, urllib.request
from pathlib import Path
DB='56bf9fcc-3f9a-43e5-82f7-8c521f5b370a'
OLD=Path('workers/gdd-d1-admin/migrations/record-access-v1.sql').read_text()
SQL="""
ALTER TABLE gdd_access_media RENAME TO gdd_access_media_v1_backup;
ALTER TABLE gdd_record_access RENAME TO gdd_record_access_v1_backup;
CREATE TABLE gdd_record_access (
 kind TEXT NOT NULL CHECK(kind IN ('people','documents','posts','media')),
 record_id TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('download','view','protected')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(kind,record_id)
);
CREATE TABLE gdd_access_media (
 kind TEXT NOT NULL CHECK(kind IN ('people','documents','posts','media')),
 record_id TEXT NOT NULL, media_ref TEXT NOT NULL, PRIMARY KEY(kind,record_id,media_ref),
 FOREIGN KEY(kind,record_id) REFERENCES gdd_record_access(kind,record_id) ON DELETE CASCADE
);
CREATE INDEX gdd_access_media_lookup_v2 ON gdd_access_media(media_ref);
INSERT INTO gdd_record_access SELECT * FROM gdd_record_access_v1_backup;
INSERT INTO gdd_access_media SELECT * FROM gdd_access_media_v1_backup;
CREATE TABLE gdd_access_migration_guard_v2 (ok INTEGER CHECK(ok=1));
INSERT INTO gdd_access_migration_guard_v2 SELECT CASE WHEN
 (SELECT count(*) FROM gdd_record_access)=(SELECT count(*) FROM gdd_record_access_v1_backup)
 AND (SELECT count(*) FROM gdd_access_media)=(SELECT count(*) FROM gdd_access_media_v1_backup)
 AND NOT EXISTS(SELECT * FROM gdd_record_access_v1_backup EXCEPT SELECT * FROM gdd_record_access)
 AND NOT EXISTS(SELECT * FROM gdd_access_media_v1_backup EXCEPT SELECT * FROM gdd_access_media)
 THEN 1 ELSE 0 END;
"""
def local_test():
 d=sqlite3.connect(':memory:')
 d.execute('PRAGMA foreign_keys=ON')
 d.executescript(OLD)
 for k in ['people','documents']:
  d.execute('INSERT INTO gdd_record_access(kind,record_id,mode) VALUES(?,?,?)',(k,k,'protected'))
  d.execute('INSERT INTO gdd_access_media VALUES(?,?,?)',(k,k,'legacy:'+k))
 d.commit()
 d.executescript(SQL)
 for k in ['posts','media']:
  d.execute('INSERT INTO gdd_record_access(kind,record_id,mode) VALUES(?,?,?)',(k,k,'view'))
  d.execute('INSERT INTO gdd_access_media VALUES(?,?,?)',(k,k,'managed:'+k))
 assert d.execute('SELECT count(*) FROM gdd_record_access').fetchone()[0]==4
 assert d.execute('SELECT count(*) FROM gdd_access_media_v1_backup').fetchone()[0]==2
 assert not d.execute('PRAGMA foreign_key_check').fetchall()
 print('POLICY_EXPANSION_LOCAL_TEST=PASS')
def remote(sql):
 url='https://api.cloudflare.com/client/v4/accounts/'+os.environ['CLOUDFLARE_ACCOUNT_ID']+'/d1/database/'+DB+'/query'
 req=urllib.request.Request(url,data=json.dumps({'sql':sql}).encode(),headers={'Authorization':'Bearer '+os.environ['CLOUDFLARE_API_TOKEN'],'Content-Type':'application/json'},method='POST')
 try:
  with urllib.request.urlopen(req,timeout=30) as r: result=json.load(r)
 except Exception as exc: raise SystemExit('D1 policy operation failed: '+type(exc).__name__)
 if not result.get('success') or not all(x.get('success') for x in result.get('result',[])):raise SystemExit('D1 policy operation rejected; inspect schema before retry')
 return result['result']
def main():
 local_test()
 rows=remote("SELECT name,sql FROM sqlite_master WHERE type='table' AND name IN ('gdd_record_access','gdd_access_media','gdd_record_access_v1_backup','gdd_access_media_v1_backup','gdd_access_migration_guard_v2')")[0]['results']
 tables={r['name']:r['sql'] for r in rows}
 if all("'posts'" in tables.get(k,'') and "'media'" in tables.get(k,'') for k in ['gdd_record_access','gdd_access_media']):
  assert 'gdd_access_migration_guard_v2' in tables
  print('POLICY_EXPANSION_ALREADY_INSTALLED');return
 assert set(tables)=={'gdd_record_access','gdd_access_media'},'Unexpected policy schema; no migration performed'
 assert all("'people'" in tables[k] and "'documents'" in tables[k] and "'posts'" not in tables[k] for k in tables)
 # D1 REST executes the semicolon-separated SQL as a batch. Originals retained.
 remote(SQL)
 guard=remote('SELECT ok FROM gdd_access_migration_guard_v2')[0]['results']
 assert guard==[{'ok':1}]
 print('POLICY_EXPANSION_ORIGINAL_ROWS_PRESERVED=TRUE')
if __name__=='__main__':
 if '--test' in __import__('sys').argv:local_test()
 else:main()
