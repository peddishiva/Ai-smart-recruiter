import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/server/database';
import { Workspace } from '../src/server/recruiting';
import { Problem } from '../src/server/http';

const role = {
  title: 'Backend developer',
  description: 'Build APIs',
  requiredSkills: ['Python'],
  employmentType: 'full-time',
  status: 'open',
};
const text = Buffer.from(
  'Riley Smith\nriley@example.test\nSoftware engineer\nBuilt Python web services and monitored production systems for a distributed team.',
);
const isStatus = (status: number) => (e: unknown) => e instanceof Problem && e.status === status;

function setup(path = ':memory:') {
  const db = openDatabase(path);
  for (const owner of ['one', 'two'])
    db.prepare('INSERT OR IGNORE INTO users VALUES (?,?,?,?)').run(owner, owner, owner, 'unusable');
  return { db, alice: new Workspace('one', db), bob: new Workspace('two', db) };
}

test('two workspaces cannot read, update, delete or download each other’s data', async () => {
  const { db, alice, bob } = setup();
  const job = alice.saveJob(role);
  const { applicationId: id } = await alice.add(job.id, 'file.txt', text);
  assert.deepEqual(bob.jobs(), []);
  assert.deepEqual(bob.applications(), []);
  for (const read of [
    () => bob.job(job.id),
    () => bob.file(job.id, id),
    () => bob.application(job.id, id),
    () => bob.change(job.id, id, { status: 'hired' }),
    () => bob.saveJob(role, job.id),
    () => bob.removeJob(job.id),
    () => bob.removeApplication(job.id, id),
  ])
    assert.throws(read, isStatus(404));
  await assert.rejects(bob.add(job.id, 'file.txt', text), isStatus(404));
  const second = alice.saveJob(role);
  assert.throws(() => alice.application(second.id, id), isStatus(404));
  assert.equal(alice.application(job.id, id).candidate.status, 'new');
  db.close();
});

test('parallel imports, renamed duplicates, independent jobs, rescore and restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'recruiter-test-'));
  const path = join(dir, 'test.sqlite');
  try {
    const { db, alice } = setup(path);
    const a = alice.saveJob(role);
    const b = alice.saveJob({ ...role, requiredSkills: ['C++'] });
    const docs = Array.from({ length: 15 }, (_, i) =>
      Buffer.concat([text, Buffer.from(' Project ' + i)]),
    );
    const [first] = await Promise.all(docs.map((doc) => alice.add(a.id, 'same.txt', doc)));
    const id = first.applicationId;
    assert.equal(alice.applications(a.id).length, 15);
    assert.equal(first.candidate.matchScore, 100);
    await assert.rejects(alice.add(a.id, 'renamed.txt', docs[0]), isStatus(409));
    const other = await alice.add(b.id, 'renamed.txt', docs[0]);
    assert.equal(other.candidate.matchScore, 0);
    alice.change(a.id, id, { note: 'Ask about scale.' });
    alice.change(a.id, id, {
      contact: {
        name: 'Riley Jones',
        email: 'riley@example.test',
        phone: '+1 555 0100',
        role: 'Developer',
        location: 'Chicago',
      },
    });
    alice.change(a.id, id, { status: 'shortlisted' });
    alice.saveJob({ ...role, requiredSkills: ['Python', 'Rust'] }, a.id);
    db.close();
    const { db: reopened, alice: session } = setup(path);
    const saved = session.application(a.id, id);
    assert.equal(saved.candidate.matchScore, 50);
    assert.equal(saved.candidate.status, 'shortlisted');
    assert.equal(saved.candidate.name, 'Riley Jones');
    assert.equal(saved.notes[0].text, 'Ask about scale.');
    assert.equal(session.application(b.id, other.applicationId).candidate.status, 'new');
    assert.deepEqual(Buffer.from(session.file(a.id, id).bytes), docs[0]);
    session.removeJob(a.id);
    assert.equal(session.applications().length, 1);
    assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM applications').get()?.n, 1);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('closing a job blocks upload, scores are server owned and interviews cannot overlap', async () => {
  const { db, alice } = setup();
  const first = alice.saveJob(role);
  const second = alice.saveJob({ ...role, status: 'closed' });
  await assert.rejects(alice.add(second.id, 'file.txt', text), isStatus(409));
  alice.saveJob(role, second.id);
  const a = await alice.add(first.id, 'first.txt', text);
  const b = await alice.add(second.id, 'second.txt', text);
  const update = (input: unknown) => alice.change(first.id, a.applicationId, input);
  assert.throws(() => update({ status: 'hired', matchScore: 0 }));
  const interview = {
    startsAt: new Date(Date.now() + 86400000).toISOString(),
    durationMinutes: 45,
    location: 'Office',
    notes: '',
  };
  assert.equal(update({ interview }).candidate.status, 'interview');
  assert.throws(() => alice.change(second.id, b.applicationId, { interview }), isStatus(409));
  assert.equal(update({ interview: null }).candidate.status, 'shortlisted');
  alice.change(second.id, b.applicationId, { interview });
  assert.equal(alice.change(second.id, b.applicationId, { status: 'hired' }).interview, undefined);
  db.close();
});
