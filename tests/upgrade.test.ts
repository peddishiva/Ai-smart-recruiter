import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openDatabase, transaction, migrateOriginals, scoreVersion } from '../src/server/database';
import { Workspace } from '../src/server/recruiting';
import { readExperience } from '../src/server/engine/profile';

test('ranges retain the original quote and count the lower bound', () => {
  for (const [phrase, expected] of [
    ['3–5 years', 3],
    ['3-5 years', 3],
    ['three to five years', 3],
    ['18 – 24 months', 1.5],
    ['2.5—4 years', 2.5],
    ['2 years and 6 months', 2.5],
  ] as const) {
    const result = readExperience([phrase + ' of experience building services.']);
    assert.equal(result?.years, expected, phrase);
    assert.ok(result?.quote.includes(phrase));
  }
  assert.equal(readExperience(['Cared for children from 3 to 5 years in a nursery.']), undefined);
});

test('migration rollback, verified backup, preview, targeted refresh, cascade and restore', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'sr-migrate-'));
  const file = path.join(folder, 'old.sqlite');
  const backup = path.join(folder, 'backup.sqlite');
  const restore = path.join(folder, 'restored.sqlite');
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ['--import', 'tsx', 'scripts/upgrade.ts', ...args], {
      encoding: 'utf8',
    });
  let db = openDatabase(file);
  try {
    const opening = {
      title: 'Analyst',
      description: 'Reporting',
      requiredSkills: ['SQL'],
      experienceRequirement: '5 years',
      employmentType: 'full-time',
      status: 'open',
    };
    const source = Buffer.from('Jordan Example\n3–5 years of experience building SQL dashboards.');
    db.exec("INSERT INTO users VALUES ('a','A','one','x'),('b','B','two','y')");
    const w = new Workspace('a', db);
    const a = w.saveJob(opening);
    const b = w.saveJob(opening);
    const id = (await w.add(a.id, 'example.txt', source)).applicationId;
    await w.add(b.id, 'example.txt', source);
    w.saveJob({ ...opening, status: 'closed' }, b.id);
    w.change(a.id, id, { note: 'Preserve this note' });
    w.change(a.id, id, { status: 'shortlisted' });
    const other = new Workspace('b', db);
    const c = other.saveJob(opening);
    await other.add(c.id, 'example.txt', source);
    // Reconstruct the exact pre-upgrade storage layout.
    db.exec(`ALTER TABLE applications DROP COLUMN scoreVersion;
 ALTER TABLE applications ADD COLUMN original BLOB NOT NULL DEFAULT X'';
 UPDATE applications SET original=(SELECT original FROM application_files WHERE applicationId=applications.id),data=json_set(data,'$.candidate.matchScore',11);
 DROP TABLE application_files;
 PRAGMA user_version=0;`);
    const before = w.application(a.id, id);
    const closed = w.applications(b.id);
    const untouched = other.applications(c.id);
    assert.throws(
      () =>
        transaction(db, () => {
          db.exec("UPDATE applications SET original=x'00'");
          migrateOriginals(db);
        }),
      /verification/,
    );
    db.close();
    assert.throws(() => openDatabase(file), /Incompatible/);
    assert.match(run('preview', file, a.id), /refreshed: 1/);
    db = new DatabaseSync(file);
    assert.equal(db.prepare('PRAGMA user_version').get()?.user_version, 0);
    db.close();
    assert.match(run('apply', file, a.id, backup), /changed: 1/);
    db = openDatabase(file);
    const upgraded = new Workspace('a', db);
    const after = upgraded.application(a.id, id);
    assert.deepEqual({ ...after, candidate: before.candidate }, before);
    assert.equal(after.candidate.status, 'shortlisted');
    assert.equal(after.candidate.matchScore, 92);
    assert.deepEqual(upgraded.applications(b.id), closed);
    assert.deepEqual(new Workspace('b', db).applications(c.id), untouched);
    assert.deepEqual(Buffer.from(upgraded.file(a.id, id).bytes), source);
    assert.throws(() => new Workspace('b', db).file(a.id, id));
    assert.equal(transaction(db, () => upgraded.refreshOpenJob(a.id)).refreshed, 0);
    assert.equal(
      db.prepare('SELECT scoreVersion FROM applications WHERE id=?').get(id)?.scoreVersion,
      scoreVersion,
    );
    assert.throws(() => transaction(db, () => upgraded.refreshOpenJob(b.id)));
    upgraded.saveJob({ ...opening, status: 'open' }, b.id);
    assert.equal(
      db.prepare('SELECT scoreVersion FROM applications WHERE jobId=?').get(b.id)?.scoreVersion,
      scoreVersion,
    );
    upgraded.removeJob(a.id);
    assert.equal(db.prepare('SELECT * FROM application_files WHERE applicationId=?').get(id), undefined);
    db.close();
    copyFileSync(backup, restore);
    db = new DatabaseSync(restore);
    assert.deepEqual(new Workspace('a', db).application(a.id, id), before);
    assert.deepEqual(
      Buffer.from(
        db.prepare('SELECT original FROM applications WHERE id=?').get(id)!.original as Uint8Array,
      ),
      source,
    );
  } finally {
    if (db.isOpen) db.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
