import type { ApplicationRecord, CandidateStatus, Job } from '@/types';

export type InsightsProps = {
  applications: ApplicationRecord[];
  jobs: Job[];
  job?: Job;
};

export const stages = [
  { id: 'new', label: 'New', color: 'bg-sky-500' },
  { id: 'reviewing', label: 'Reviewing', color: 'bg-amber-500' },
  { id: 'shortlisted', label: 'Shortlisted', color: 'bg-teal-600' },
  { id: 'interview', label: 'Interview', color: 'bg-violet-500' },
  { id: 'hired', label: 'Hired', color: 'bg-emerald-800' },
  { id: 'rejected', label: 'Rejected', color: 'bg-slate-400' },
] as const satisfies ReadonlyArray<{ id: CandidateStatus; label: string; color: string }>;

export function stageCounts(applications: ApplicationRecord[]) {
  const counts: Record<CandidateStatus, number> = {
    new: 0,
    reviewing: 0,
    shortlisted: 0,
    interview: 0,
    hired: 0,
    rejected: 0,
  };
  for (const app of applications) counts[app.candidate.status]++;
  return counts;
}

export function candidatesPath(job?: Job) {
  return job ? `/jobs/${job.id}/candidates` : '/candidates';
}

export function jobTitles(jobs: Job[]) {
  return new Map(jobs.map((job) => [job.id, job.title]));
}

export function forRole(applications: ApplicationRecord[], id?: string) {
  return id ? applications.filter((app) => app.jobId === id) : applications;
}

export function scheduledInterviews(applications: ApplicationRecord[]) {
  return applications
    .flatMap((app) => {
      if (!app.interview) return [];
      const start = Date.parse(app.interview.startsAt);
      const end = start + app.interview.durationMinutes * 60_000;
      return [{ app, interview: app.interview, start, end }];
    })
    .sort((a, b) => a.start - b.start);
}

export type Meeting = ReturnType<typeof scheduledInterviews>[number];

// Local calendar keys must not use toISOString(), which would roll some days into UTC.
export function dayKey(timestamp: number) {
  const date = new Date(timestamp);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function clockTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function dayLabel(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
