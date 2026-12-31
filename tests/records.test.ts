import assert from 'node:assert/strict';
import test from 'node:test';
import type { ApplicationRecord } from '../src/types';
import { openDatabase, transaction } from '../src/server/database';
import { Problem } from '../src/server/http';
import { Workspace } from '../src/server/recruiting';

const opening = {
  title: 'Support specialist',
  description: 'Help customers',
  requiredSkills: ['Zendesk'],
  experienceRequirement: '4 years',
  employmentType: 'full-time',
  status: 'open',
};
const resume = Buffer.from(
  'Jamie Example\njamie@example.test\n2 years of experience in support with Zendesk and Salesforce.',
);
const isStatus = (status: number) => (error: unknown) => error instanceof Problem && error.status === status;
const tomorrow = (hours = 0) => new Date(Date.now() + 86_400_000 + hours * 3_600_000).toISOString();

function setup() {
  const db = openDatabase(':memory:');
  for (const id of ['one', 'two']) db.prepare('INSERT INTO users VALUES (?,?,?,?)').run(id, id, id, 'unusable');
  return { db, workspace: new Workspace('one', db), other: new Workspace('two', db) };
}

test('rescoring refreshes evidence and leaves every human decision and the original file alone', async () => {
  const { db, workspace } = setup();
  const job = workspace.saveJob(opening);
  const { applicationId: id, createdAt } = await workspace.add(job.id, 'original name.txt', resume);
  const contact = { name: 'J. Corrected', email: '', phone: '+1 202 555 0100', role: 'Lead', location: 'Leeds' };
  workspace.change(job.id, id, { contact });
  workspace.change(job.id, id, { note: 'Call after five.' });
  workspace.change(job.id, id, {
    interview: { startsAt: tomorrow(), durationMinutes: 30, location: 'Room 1', notes: 'Bring laptop' },
  });
  const before = workspace.application(job.id, id);

  // Imitate a record stored by an earlier engine that read a different duration.
  const stored = JSON.parse(
    String(db.prepare('SELECT data FROM applications WHERE id=?').get(id)?.data),
  ) as ApplicationRecord;
  stored.candidate.experienceYears = 1;
  stored.candidate.experienceSummary = '1 year stated in résumé';
  db.prepare('UPDATE applications SET data=? WHERE id=?').run(JSON.stringify(stored), id);

  workspace.saveJob({ ...opening, requiredSkills: ['Zendesk', 'Salesforce', 'Rust'] }, job.id);
  const after = workspace.application(job.id, id);
  assert.notEqual(after.candidate.matchScore, before.candidate.matchScore);
  assert.equal(after.candidate.experienceSummary, '2 years stated in résumé');
  assert.equal(after.candidate.experienceYears, 2);
  assert.deepEqual(Buffer.from(workspace.file(job.id, id).bytes), resume);
  assert.equal(workspace.file(job.id, id).name, 'original name.txt');
  assert.equal(after.applicationId, id);
  assert.equal(after.createdAt, createdAt);
  assert.equal(after.candidate.status, 'interview');
  assert.deepEqual(after.notes, before.notes);
  assert.deepEqual(after.interview, before.interview);
  assert.equal(after.resumeText, before.resumeText);
  for (const [field, value] of Object.entries(contact))
    assert.equal(after.candidate[field as keyof typeof contact], value);
  assert.deepEqual(after.history.slice(1), before.history);
  db.close();
});

test('edits that do not touch the criteria do not rescore stored applications', async () => {
  const { db, workspace } = setup();
  const job = workspace.saveJob(opening);
  const { applicationId: id } = await workspace.add(job.id, 'a.txt', resume);
  const before = workspace.application(job.id, id);
  workspace.saveJob({ ...opening, description: 'Reworded', status: 'paused' }, job.id);
  assert.deepEqual(workspace.application(job.id, id), before);
  db.close();
});

test('a failure inside a transaction leaves no partial change and the database stays usable', async () => {
  const { db, workspace } = setup();
  const job = workspace.saveJob(opening);
  const { applicationId: id } = await workspace.add(job.id, 'a.txt', resume);
  const snapshot = () => JSON.stringify([workspace.jobs(), workspace.application(job.id, id)]);
  const before = snapshot();
  assert.throws(
    () =>
      transaction(db, () => {
        db.prepare('DELETE FROM applications').run();
        db.prepare("UPDATE jobs SET updated='x'").run();
        throw new Error('Simulated failure');
      }),
    /Simulated failure/,
  );
  assert.equal(snapshot(), before);
  // Reject the final write of a job edit, after its applications were already rescored.
  db.exec(`CREATE TRIGGER refuse BEFORE UPDATE ON applications BEGIN SELECT RAISE(ABORT,'disk problem'); END`);
  assert.throws(() => workspace.saveJob({ ...opening, requiredSkills: ['Rust'] }, job.id), /disk problem/);
  assert.equal(snapshot(), before);
  // A statement that ends the transaction itself must not hide the original error.
  db.exec('DROP TRIGGER refuse');
  db.exec(`CREATE TRIGGER refuse BEFORE UPDATE ON applications BEGIN SELECT RAISE(ROLLBACK,'disk full'); END`);
  assert.throws(() => workspace.change(job.id, id, { note: 'Lost' }), /disk full/);
  db.exec('DROP TRIGGER refuse');
  assert.equal(snapshot(), before);
  workspace.change(job.id, id, { note: 'Saved' });
  assert.equal(workspace.application(job.id, id).notes.length, 1);
  db.close();
});

test('an upload that finishes after its job was closed, edited or deleted uses the current job', async () => {
  const { db, workspace } = setup();
  const closing = workspace.saveJob(opening);
  const late = workspace.add(closing.id, 'a.txt', resume);
  workspace.saveJob({ ...opening, status: 'closed' }, closing.id);
  await assert.rejects(late, isStatus(409));
  const edited = workspace.saveJob(opening);
  const rescored = workspace.add(edited.id, 'a.txt', resume);
  workspace.saveJob({ ...opening, requiredSkills: ['Rust'], experienceRequirement: '' }, edited.id);
  assert.equal((await rescored).candidate.matchScore, 0);
  const removed = workspace.saveJob(opening);
  const orphan = workspace.add(removed.id, 'a.txt', resume);
  workspace.removeJob(removed.id);
  await assert.rejects(orphan, isStatus(404));
  assert.equal(db.prepare('SELECT count(*) AS n FROM applications').get()?.n, 1);
  db.close();
});

test('identical bytes submitted together are stored once per job and once in a second job', async () => {
  const { db, workspace } = setup();
  const first = workspace.saveJob(opening);
  const second = workspace.saveJob(opening);
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, i) => workspace.add(first.id, 'copy ' + i + '.txt', resume)),
  );
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  for (const item of results) if (item.status === 'rejected') assert.ok(isStatus(409)(item.reason));
  const elsewhere = await workspace.add(second.id, 'copy.txt', resume);
  const [original] = workspace.applications(first.id);
  workspace.change(first.id, original.applicationId, { status: 'rejected' });
  assert.equal(workspace.application(second.id, elsewhere.applicationId).candidate.status, 'new');
  workspace.removeApplication(first.id, original.applicationId);
  assert.equal(workspace.applications().length, 1);
  db.close();
});

test('interviews may touch but not overlap, and each workspace has its own calendar', async () => {
  const { db, workspace, other } = setup();
  const job = workspace.saveJob(opening);
  const foreign = other.saveJob(opening);
  const add = (n: number) => workspace.add(job.id, n + '.txt', Buffer.concat([resume, Buffer.from(' ' + n)]));
  const [a, b, c] = [await add(1), await add(2), await add(3)];
  const guest = await other.add(foreign.id, 'a.txt', resume);
  const at = (startsAt: string) => ({
    interview: { startsAt, durationMinutes: 60, location: 'Room 1', notes: '' },
  });
  const start = tomorrow();
  workspace.change(job.id, a.applicationId, at(start));
  other.change(foreign.id, guest.applicationId, at(start));
  workspace.change(job.id, b.applicationId, at(new Date(Date.parse(start) + 3_600_000).toISOString()));
  const middle = at(new Date(Date.parse(start) + 1_800_000).toISOString());
  assert.throws(() => workspace.change(job.id, c.applicationId, middle), isStatus(409));
  assert.throws(() => workspace.change(job.id, c.applicationId, at('2020-01-01T10:00:00Z')), isStatus(400));
  workspace.change(job.id, c.applicationId, { status: 'rejected' });
  assert.throws(() => workspace.change(job.id, c.applicationId, at(tomorrow(9))), isStatus(409));
  assert.equal(workspace.application(job.id, c.applicationId).interview, undefined);
  db.close();
});
