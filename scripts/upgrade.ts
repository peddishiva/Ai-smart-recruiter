// Offline operator command. Stop every writer before applying.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { transaction, migrateOriginals } from '../src/server/database';
import { Workspace } from '../src/server/recruiting';

function main() {
  const [mode, source, scope, backup, ...extra] = process.argv.slice(2);
  if (
    !['preview', 'apply'].includes(mode) ||
    !source ||
    !existsSync(source) ||
    !scope ||
    extra.length ||
    (mode === 'apply' ? !backup : !!backup)
  )
    throw Error(
      'Usage: tsx scripts/upgrade.ts preview <database> <job-id|--open|--schema-only> OR apply <database> <scope> <new-backup-path>',
    );
  const dir = mkdtempSync(path.join(tmpdir(), 'recruiter-check-'));
  try {
    const snapshot = backup || path.join(dir, 'preview.sqlite');
    execFileSync(process.execPath, ['scripts/backup-database.mjs', 'backup', source, snapshot], {
      stdio: 'inherit',
    });
    const db = new DatabaseSync(mode === 'preview' ? snapshot : source);
    try {
      db.exec('PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON; PRAGMA busy_timeout=5000');
      const stats = transaction(db, () => {
        const version = db.prepare('PRAGMA user_version').get()?.user_version;
        if (version === 0) migrateOriginals(db);
        else if (version !== 1) throw Error('Unsupported schema');
        const jobs = db
          .prepare(
            "SELECT id,userId FROM jobs WHERE json_extract(data,'$.status')='open' AND (?='--open' OR id=?)",
          )
          .all(scope, scope);
        if (!jobs.length && !['--open', '--schema-only'].includes(scope))
          throw Error('Open job not found');
        let refreshed = 0,
          changed = 0;
        for (const job of jobs) {
          const result = new Workspace(String(job.userId), db).refreshOpenJob(String(job.id));
          refreshed += result.refreshed;
          changed += result.changed;
        }
        if (
          db.prepare('PRAGMA foreign_key_check').get() ||
          db.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok'
        )
          throw Error('Integrity check failed');
        return { migrated: version === 0, openJobsInScope: jobs.length, refreshed, changed };
      });
      console.log(mode, stats);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
main();
