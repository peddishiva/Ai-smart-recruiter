import assert from 'node:assert/strict';
import test from 'node:test';
import type { ApplicationRecord, Job } from '../src/types';
import { analyzeResume } from '../src/server/engine/analyze';
import { applicationCsv, interviewCalendar } from '../src/workspace/insights/downloads';
import { dayKey, forRole, scheduledInterviews } from '../src/workspace/insights/model';
import {
  byRole,
  scoreGroups,
  skillCoverage,
  withinWindow,
} from '../src/workspace/insights/reportsModel';

const createdAt = '2026-01-17T01:00:00.000Z';
const developer: Job = {
  id: 'developer',
  title: 'Developer',
  location: '',
  department: '',
  description: '',
  employmentType: 'full-time',
  status: 'open',
  requiredSkills: ['SQL', 'React'],
  responsibilities: [],
  preferredSkills: [],
  experienceRequirement: '',
  educationRequirement: '',
  certifications: [],
  otherCriteria: [],
  createdAt,
  updatedAt: createdAt,
  candidateCount: 0,
  interviewCount: 0,
  shortlistedCount: 0,
};
const analyst: Job = { ...developer, title: 'Analyst', id: 'analyst', requiredSkills: ['sql'] };

function record(job: Job, id: string, skills: string): ApplicationRecord {
  const candidate = analyzeResume('Test Reviewer\nSkills: ' + skills, job);
  return {
    applicationId: id,
    jobId: job.id,
    createdAt,
    updatedAt: createdAt,
    notes: [],
    history: [],
    resumeFileType: 'txt',
    resumeFileSize: 36,
    resumeFileName: 'profile.txt',
    candidate: { ...candidate, applicationId: id, id },
  };
}

const interview = {
  startsAt: '2026-01-18T00:15:00+05:30',
  durationMinutes: 30,
  location: 'Office, A; B\r\nATTENDEE:example',
  notes: 'Private interview notes',
};

test('report totals are scoped to the job and coverage excludes jobs without that requirement', () => {
  const a = record(developer, 'a', 'SQL and React');
  const b = record(developer, 'b', 'SQL');
  const c = record(analyst, 'c', 'React');
  c.candidate.status = 'hired';
  const rows = [a, b, c];
  assert.deepEqual(forRole(rows, developer.id), [a, b]);
  assert.deepEqual(skillCoverage(rows, [developer, analyst]), [
    { skill: 'SQL', required: 3, found: 2 },
    { skill: 'React', required: 2, found: 1 },
  ]);
  assert.deepEqual(scoreGroups(rows), { mean: 50, counts: [1, 0, 1, 0, 1] });
  const roles = byRole(rows, [analyst, developer]);
  assert.equal(roles[0].total, 2);
  assert.equal(roles[0].mean, 75);
  assert.equal(roles[1].counts.hired, 1);
});

test('application date windows begin at local midnight', () => {
  const start = new Date(2026, 2, 6, 0, 0).getTime();
  const now = new Date(2026, 2, 12, 23, 59).getTime();
  const row = record(developer, 'a', 'React');
  const first = { ...row, createdAt: new Date(start).toISOString() };
  const before = { ...row, createdAt: new Date(start - 1).toISOString() };
  assert.deepEqual(withinWindow([before, first], 7, now), [first]);
  assert.equal(dayKey(start), '2026-03-06');
  assert.equal(dayKey(start - 1), '2026-03-05');
});

test('export quotes delimiters, neutralizes formula text, and excludes private notes and raw content', () => {
  const app = record(developer, 'a', 'React');
  app.candidate.name = '  =SUM(1,2)';
  app.candidate.email = '@formula';
  app.resumeText = 'Private résumé text';
  app.notes = [{ id: 'note', text: 'Private notes', createdAt }];
  app.interview = interview;
  const csv = applicationCsv([app], [{ ...developer, title: 'Lead, "data"' }]);
  assert.ok(csv.includes('"Lead, ""data"""'));
  assert.ok(csv.includes('"\'  =SUM(1,2)"'));
  assert.ok(csv.includes('"\'@formula"'));
  assert.ok(csv.includes('2026-01-17T18:45:00.000Z'));
  assert.doesNotMatch(csv, /Private|ATTENDEE/);
});

test('calendar retains historical interviews after a hire and excludes applications without meetings', () => {
  const first = record(developer, 'a', 'React');
  first.candidate.status = 'hired';
  first.interview = interview;
  const next = record(analyst, 'b', 'SQL');
  next.interview = { ...interview, startsAt: '2026-01-18T12:00:00Z' };
  const meetings = scheduledInterviews([next, record(analyst, 'c', 'SQL'), first]);
  assert.deepEqual(
    meetings.map((item) => item.app.applicationId),
    ['a', 'b'],
  );
  assert.equal(meetings[0].end - meetings[0].start, 30 * 60_000);
  assert.equal(meetings[0].interview.notes, interview.notes);
});

test('calendar file uses UTC, folds Unicode lines and omits private recruiter notes', () => {
  const app = record(analyst, 'a', 'SQL');
  assert.equal(interviewCalendar(app, 'Analyst'), '');
  app.interview = interview;
  const title = 'Développeur 📈 '.repeat(12);
  const calendar = interviewCalendar(app, title);
  assert.ok(calendar.includes('DTSTART:20260117T184500Z'));
  assert.ok(calendar.includes('DTEND:20260117T191500Z'));
  assert.ok(calendar.includes('LOCATION:Office\\, A\\; B\\nATTENDEE:example'));
  assert.ok(calendar.replaceAll('\r\n ', '').includes(title));
  assert.ok(calendar.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  assert.doesNotMatch(calendar, /Private interview notes|\r\nATTENDEE/);
});
