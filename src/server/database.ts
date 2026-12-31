import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export const scoreVersion = 'evidence-2';
const filesTable = `CREATE TABLE application_files (
  applicationId TEXT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  original BLOB NOT NULL
) STRICT;`;

// Called only by the offline maintenance tool inside its upgrade transaction.
export function migrateOriginals(db: DatabaseSync) {
  if (db.prepare('PRAGMA user_version').get()?.user_version !== 0)
    throw new Error('Expected a legacy database');
  db.exec(filesTable);
  db.exec('INSERT INTO application_files SELECT id,original FROM applications');
  for (const row of db
    .prepare(
      'SELECT a.digest,f.original FROM applications a LEFT JOIN application_files f ON f.applicationId=a.id',
    )
    .iterate()) {
    if (
      !(row.original instanceof Uint8Array) ||
      createHash('sha256').update(row.original).digest('hex') !== row.digest
    )
      throw new Error('Original file verification failed');
  }
  db.exec(`ALTER TABLE applications DROP COLUMN original;
    ALTER TABLE applications ADD COLUMN scoreVersion TEXT NOT NULL DEFAULT 'legacy';
    PRAGMA user_version=1;`);
}

export function openDatabase(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;');
    const version = db.prepare('PRAGMA user_version').get()?.user_version;
    if (version === 1) {
      db.exec('PRAGMA journal_mode=WAL');
      return db;
    }
    if (
      version !== 0 ||
      db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='applications'").get()
    )
      throw new Error('Incompatible schema. See docs/UPGRADE.md before starting Smart Recruiter.');
    db.exec('PRAGMA journal_mode=WAL');
    transaction(db, () => {
      if (db.prepare('PRAGMA user_version').get()?.user_version === 1) return;
      db.exec(`

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL CHECK(json_valid(data)), updated TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS jobs_owner ON jobs(userId,updated);
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY, jobId TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      digest TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), content TEXT NOT NULL, scoreVersion TEXT NOT NULL DEFAULT 'legacy',
      UNIQUE(jobId,digest)
    ) STRICT;
    ${filesTable}
    PRAGMA user_version=1;
  `);
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

let connection: DatabaseSync | undefined;
export function database() {
  return (connection ??= openDatabase(
    path.resolve(process.env.RECRUITER_DATABASE || '.data/recruiter.sqlite'),
  ));
}

// Never await inside a transaction. Parse documents before acquiring the write lock.
export function transaction<T>(db: DatabaseSync, run: () => T) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = run();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // SQLite already ended the transaction, for example when the disk is full.
    }
    throw error;
  }
}
