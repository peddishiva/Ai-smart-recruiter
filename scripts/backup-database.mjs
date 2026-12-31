// Make or check a consistent copy of a Smart Recruiter database.
//
//   node scripts/backup-database.mjs backup <database> <new backup file>
//   node scripts/backup-database.mjs verify <database or backup>
//
// The source is opened read-only and may be in use. An existing file is never overwritten.
// A backup holds résumés, notes, password hashes and sessions, so store it as privately as
// the original. See docs/OPERATIONS.md for restoring one.
import { createHash } from 'node:crypto';
import { chmodSync, closeSync, openSync, existsSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

class UsageError extends Error {}

function open(file) {
  if (!existsSync(file) || !statSync(file).isFile())
    throw new UsageError('There is no database at ' + file);
  const db = new DatabaseSync(file, { readOnly: true });
  db.exec('PRAGMA busy_timeout=5000');
  return db;
}

function verify(file) {
  const db = open(file);
  try {
    const [{ integrity_check: integrity }] = db.prepare('PRAGMA integrity_check').all();
    if (integrity !== 'ok') throw new Error('The database is damaged: ' + integrity);
    if (db.prepare('PRAGMA foreign_key_check').all().length)
      throw new Error('Some records have no owner.');
    // Every original must still hash to the digest recorded when it was uploaded.
    const query =
      db.prepare('PRAGMA user_version').get().user_version === 0
        ? 'SELECT id,digest,original FROM applications'
        : 'SELECT id,digest,original FROM applications LEFT JOIN application_files ON applicationId=id';
    for (const row of db.prepare(query).iterate())
      if (!row.original || createHash('sha256').update(row.original).digest('hex') !== row.digest)
        throw new Error('The stored file for application ' + row.id + ' has changed.');
    const count = (table) => Number(db.prepare('SELECT count(*) AS total FROM ' + table).get().total);
    return { accounts: count('users'), jobs: count('jobs'), applications: count('applications') };
  } finally {
    db.close();
  }
}

function backup(source, target) {
  if (existsSync(target)) throw new UsageError('Choose a new file name. This one exists: ' + target);
  if (!existsSync(path.dirname(target))) throw new UsageError('Create the backup folder first.');
  const db = open(source);
  let reserved = false;
  try {
    closeSync(openSync(target, 'wx', 0o600));
    reserved = true;
    // One statement reads a single consistent snapshot, including changes still in the WAL file.
    db.prepare('VACUUM INTO ?').run(target);
  } catch (error) {
    if (reserved) rmSync(target, { force: true });
    throw error;
  } finally {
    db.close();
  }
  chmodSync(target, 0o600);
  return verify(target);
}

const [action, ...files] = process.argv.slice(2);
try {
  const paths = files.map((file) => path.resolve(file));
  if (action === 'backup' && paths.length === 2) console.log('Backup verified.', backup(...paths));
  else if (action === 'verify' && paths.length === 1)
    console.log('Database verified.', verify(...paths));
  else throw new UsageError('Usage: backup <database> <new backup file> | verify <database>');
} catch (error) {
  console.error(error instanceof UsageError ? error.message : 'Failed. ' + error.message);
  process.exitCode = 1;
}
