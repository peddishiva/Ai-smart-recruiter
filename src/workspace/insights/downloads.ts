import type { ApplicationRecord, Job } from '@/types';
import { dayKey, jobTitles } from './model';

function saveFile(name: string, type: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function cell(value: string | number) {
  const raw = String(value);
  // Quoting escapes delimiters but spreadsheet apps still evaluate formula prefixes.
  const safe = /^[\s\u0000-\u001f\ufeff]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(raw) ? "'" + raw : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function applicationCsv(applications: ApplicationRecord[], jobs: Job[]) {
  const titles = jobTitles(jobs);
  const rows = [
    [
      'Job',
      'Job ID',
      'Application ID',
      'Application date (UTC)',
      'Name',
      'Email',
      'Stage',
      'Match (%)',
      'Matched skills',
      'Missing required skills',
      'Interview start (UTC)',
    ],
    ...applications.map(({ jobId, applicationId, createdAt, candidate, interview }) => [
      titles.get(jobId) ?? '',
      jobId,
      applicationId,
      new Date(createdAt).toISOString(),
      candidate.name,
      candidate.email ?? '',
      candidate.status,
      candidate.matchScore,
      candidate.matchAnalysis.matchedSkills.join(', '),
      candidate.matchAnalysis.missingSkills.join(', '),
      interview ? new Date(interview.startsAt).toISOString() : '',
    ]),
  ];
  return '\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function downloadCsv(applications: ApplicationRecord[], jobs: Job[]) {
  saveFile(
    'applications-' + dayKey(Date.now()) + '.csv',
    'text/csv;charset=utf-8',
    applicationCsv(applications, jobs),
  );
}

function utcTime(timestamp: number) {
  return new Date(timestamp).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function calendarText(value: string) {
  return value.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 folds content lines at 75 octets without splitting UTF-8 characters.
function foldLine(line: string) {
  const encoder = new TextEncoder();
  let buffer = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      buffer += '\r\n ';
      bytes = 1;
    }
    buffer += char;
    bytes += size;
  }
  return buffer;
}

export function interviewCalendar(app: ApplicationRecord, jobTitle: string) {
  if (!app.interview) return '';
  const { startsAt, location, durationMinutes } = app.interview;
  const start = Date.parse(startsAt);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Smart Recruiter//Interviews//EN',
    'BEGIN:VEVENT',
    'UID:' + calendarText(app.applicationId) + '@smart-recruiter.local',
    'DTSTAMP:' + utcTime(Date.now()),
    'DTSTART:' + utcTime(start),
    'DTEND:' + utcTime(start + durationMinutes * 60_000),
    'SUMMARY:' + calendarText('Interview with ' + app.candidate.name + ' · ' + jobTitle),
    'LOCATION:' + calendarText(location),
    'CLASS:PRIVATE',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join('\r\n');
}

export function downloadInterview(app: ApplicationRecord, jobTitle: string) {
  if (!app.interview) return;
  const day = dayKey(Date.parse(app.interview.startsAt));
  saveFile('interview-' + day + '.ics', 'text/calendar;charset=utf-8', interviewCalendar(app, jobTitle));
}
