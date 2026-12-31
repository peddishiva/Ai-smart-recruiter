import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

export function openDatabase(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    PRAGMA secure_delete=ON;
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
      digest TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), content TEXT NOT NULL, original BLOB NOT NULL,
      UNIQUE(jobId,digest)
    ) STRICT;
  `);
  return db;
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
