import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase } from '../src/server/database';
import { Workspace } from '../src/server/recruiting';

const script = (...args: string[]) =>
  spawnSync(process.execPath, ['--no-warnings', 'scripts/backup-database.mjs', ...args], { encoding: 'utf8' });
const opening = {
  title: 'Analyst',
  description: 'Report on sales',
  requiredSkills: ['SQL'],
  employmentType: 'full-time',
  status: 'open',
};

test('a backup of a database in use restores every record, file and decision', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'recruiter-backup-'));
  const [live, copy, restored] = ['live', 'copy', 'restored'].map((name) => path.join(folder, name + '.sqlite'));
  const db = openDatabase(live);
  try {
    for (const id of ['one', 'two']) db.prepare('INSERT INTO users VALUES (?,?,?,?)').run(id, id, id, 'unusable');
    const workspace = new Workspace('one', db);
    const job = workspace.saveJob(opening);
    const files = Array.from({ length: 6 }, (_, i) =>
      Buffer.from('Robin Example\nBuilt SQL reports for region ' + i + ' and 日本語 notes.\r\n'),
    );
    const ids: string[] = [];
    for (const [i, file] of files.entries()) ids.push((await workspace.add(job.id, i + '.txt', file)).applicationId);
    workspace.removeApplication(job.id, ids[2]);
    workspace.change(job.id, ids[0], { note: 'Ask about dashboards.' });
    workspace.change(job.id, ids[1], {
      interview: {
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        durationMinutes: 30,
        location: 'Room 1',
        notes: '',
      },
    });
    const state = (from: Workspace) => ({
      jobs: from.jobs(),
      applications: from.applications().map((item) => from.application(job.id, item.applicationId)),
      files: from.applications().map((item) => Buffer.from(from.file(job.id, item.applicationId).bytes).toString('hex')),
    });
    const expected = state(workspace);
    // Recent writes are still in the WAL file, which a plain copy of the main file would miss.
    assert.ok(statSync(live + '-wal').size > 0);

    const made = script('backup', live, copy);
    assert.equal(made.status, 0, made.stderr);
    assert.match(made.stdout, /accounts: 2, jobs: 1, applications: 5/);
    assert.ok(!existsSync(copy + '-wal'));

    // Changes after the backup must not reach it, and the source must stay writable.
    workspace.change(job.id, ids[0], { status: 'rejected' });
    copyFileSync(copy, restored);
    const reopened = openDatabase(restored);
    try {
      const recovered = new Workspace('one', reopened);
      assert.deepEqual(state(recovered), expected);
      assert.deepEqual(new Workspace('two', reopened).jobs(), []);
      recovered.change(job.id, ids[0], { note: 'Written after recovery' });
      await assert.rejects(recovered.add(job.id, 'again.txt', files[0]), /already in this job/);
    } finally {
      reopened.close();
    }
  } finally {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

test('backup refuses to overwrite files and verify reports damage', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'recruiter-backup-'));
  const [live, copy] = ['live', 'copy'].map((name) => path.join(folder, name + '.sqlite'));
  try {
    const db = openDatabase(live);
    db.prepare('INSERT INTO users VALUES (?,?,?,?)').run('one', 'one', 'one', 'unusable');
    const workspace = new Workspace('one', db);
    const job = workspace.saveJob(opening);
    await workspace.add(job.id, 'a.txt', Buffer.from('Robin Example\nBuilt SQL reports for retail.'));
    writeFileSync(copy, 'keep me');
    assert.equal(script('backup', live, copy).status, 1);
    assert.equal(readFileSync(copy, 'utf8'), 'keep me');
    assert.equal(script('backup', path.join(folder, 'absent.sqlite'), path.join(folder, 'new.sqlite')).status, 1);
    assert.ok(!existsSync(path.join(folder, 'absent.sqlite')));
    assert.equal(script().status, 1);
    assert.equal(script('verify', live).status, 0);
    db.prepare("UPDATE application_files SET original=x'00'").run();
    db.close();
    const damaged = script('verify', live);
    assert.equal(damaged.status, 1);
    assert.match(damaged.stderr, /has changed/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
