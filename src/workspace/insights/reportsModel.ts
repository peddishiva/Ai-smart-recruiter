import type { ApplicationRecord, Job } from '@/types';
import { stageCounts } from './model';

// Include the entire local day at the start of a rolling window even across DST.
export function withinWindow(applications: ApplicationRecord[], days: number, now: number) {
  if (!days) return applications;
  const first = new Date(now);
  first.setDate(first.getDate() - days + 1);
  first.setHours(0, 0, 0, 0);
  return applications.filter((app) => Date.parse(app.createdAt) >= first.getTime());
}

export function scoreGroups(applications: ApplicationRecord[]) {
  const counts = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const { candidate } of applications) {
    const score = candidate.matchScore;
    counts[Math.min(4, Math.floor(score / 20))]++;
    sum += score;
  }
  return { counts, mean: applications.length ? Math.round(sum / applications.length) : 0 };
}

export function skillCoverage(applications: ApplicationRecord[], jobs: Job[]) {
  const groups = new Map<string, { skill: string; found: number; required: number }>();
  const requirements = new Map(
    jobs.map((job) => [
      job.id,
      new Map(job.requiredSkills.map((skill) => [skill.trim().toLowerCase(), skill])),
    ]),
  );
  for (const { jobId, candidate } of applications) {
    const skills = requirements.get(jobId);
    if (!skills) continue;
    const matched = new Set(
      candidate.matchAnalysis.matchedSkills.map((skill) => skill.trim().toLowerCase()),
    );
    for (const [key, skill] of skills) {
      const group = groups.get(key) ?? { skill, found: 0, required: 0 };
      group.required++;
      if (matched.has(key)) group.found++;
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.required - a.required || b.found - a.found || a.skill.localeCompare(b.skill, 'en'),
  );
}

export function byRole(applications: ApplicationRecord[], jobs: Job[]) {
  const grouped = new Map<string, ApplicationRecord[]>();
  for (const app of applications) {
    const group = grouped.get(app.jobId) ?? [];
    group.push(app);
    grouped.set(app.jobId, group);
  }
  return jobs
    .flatMap((job) => {
      const rows = grouped.get(job.id);
      if (!rows?.length) return [];
      return [{ job, total: rows.length, counts: stageCounts(rows), mean: scoreGroups(rows).mean }];
    })
    .sort((a, b) => b.total - a.total);
}
