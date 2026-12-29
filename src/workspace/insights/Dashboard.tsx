import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { ChevronDown, ChevronRight, CloudUpload, Plus } from 'lucide-react';
import { Avatar, detailUrl } from '../pipeline/shared';
import { GettingStarted } from './GettingStarted';
import { Schedule } from './Schedule';
import {
  candidatesPath,
  forRole,
  jobTitles,
  scheduledInterviews,
  stageCounts,
  stages,
  type InsightsProps,
} from './model';
import { useClock } from './shared';

function ReviewQueue({ applications, jobs, job }: InsightsProps) {
  const [role, setRole] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const titles = jobTitles(jobs);
  const queue = forRole(applications, role).sort(
    (a, b) =>
      b.candidate.matchScore - a.candidate.matchScore || a.createdAt.localeCompare(b.createdAt),
  );
  const current = expanded ?? queue[0]?.applicationId;
  const roles = jobs.filter((j) => applications.some((a) => a.jobId === j.id));
  const selected = job || roles.find((j) => j.id === role);
  return (
    <section className="min-w-0 rounded-[20px] bg-surface px-5 py-6 shadow-[var(--shadow-card)] sm:px-7">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[22px] leading-tight font-[630] tracking-[-.03em]">Ready for review</h2>
        {!job && roles.length > 1 && (
          <label className="relative inline-flex min-h-8 max-w-full items-center gap-1 rounded-full bg-surface-hover px-3 text-[13px] font-medium text-ink-secondary focus-within:ring-2 focus-within:ring-accent">
            <span className="max-w-[170px] truncate">{selected?.title || 'All jobs'}</span>
            <ChevronDown size={14} />
            <select
              aria-label="Filter reviews by job"
              className="absolute inset-0 w-full opacity-0"
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setExpanded(null);
              }}
            >
              <option value="">All jobs</option>
              {roles.map((j) => (
                <option value={j.id} key={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {queue.length === 0 && (
        <p className="py-9 text-ink-muted">You’re caught up. New applications will appear here.</p>
      )}
      <ul className="divide-y divide-line-subtle">
        {queue.slice(0, 5).map((app) => {
          const { candidate: c, applicationId: id } = app;
          const analysis = c.matchAnalysis;
          const open = current === id;
          const excerpt = analysis.evidence[0]?.detail;
          return (
            <li key={id}>
              <button
                type="button"
                className="group flex w-full items-center gap-3 rounded-lg py-4 text-left sm:gap-4"
                aria-expanded={open}
                aria-controls={'review-' + id}
                onClick={() => setExpanded(open ? '' : id)}
              >
                <Avatar name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold tracking-[-.02em] group-hover:text-accent-text">
                    {c.name}
                  </span>
                  <span className="block truncate text-[13px] text-ink-muted">
                    {job ? app.resumeFileName : titles.get(app.jobId)}
                  </span>
                </span>
                <span className="text-[15px] font-semibold tabular-nums">
                  {c.matchScore}%{' '}
                  <span className="hidden text-[13px] font-normal text-ink-muted sm:inline">
                    match
                  </span>
                </span>
                <ChevronDown
                  size={17}
                  className={
                    'text-ink-muted transition-transform motion-reduce:transition-none ' +
                    (open ? 'rotate-180' : '')
                  }
                />
              </button>
              <div
                id={'review-' + id}
                inert={!open}
                className={
                  'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ' +
                  (open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')
                }
              >
                <div className="min-h-0 overflow-hidden">
                  <div className="pb-5 sm:pl-[52px]">
                    {excerpt && (
                      <blockquote className="max-w-[58ch] text-[15px] leading-relaxed tracking-[-.01em] text-ink-secondary [overflow-wrap:anywhere]">
                        “{excerpt}”
                      </blockquote>
                    )}
                    {analysis.missingSkills.length > 0 && (
                      <p className="mt-2 text-[13px] text-ink-muted [overflow-wrap:anywhere]">
                        Check for {analysis.missingSkills.join(', ')}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      {analysis.requiredSkillsTotal > 0 && (
                        <span className="text-ink-muted">
                          {analysis.requiredSkillsMatched} of {analysis.requiredSkillsTotal}{' '}
                          required skills found
                        </span>
                      )}
                      <Link
                        href={detailUrl(app)}
                        className="inline-flex items-center font-medium text-accent-text hover:underline"
                      >
                        View application
                        <ChevronRight size={15} />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Link
        href={candidatesPath(selected)}
        className="flex items-center gap-0.5 border-t border-line-subtle pt-5 font-medium text-accent-text hover:underline"
      >
        All candidates <ChevronRight size={15} />
      </Link>
    </section>
  );
}

export function Dashboard({ applications, jobs, job }: InsightsProps) {
  const now = useClock();
  const scoped = forRole(applications, job?.id);
  const pending = scoped.filter((a) => ['new', 'reviewing'].includes(a.candidate.status));
  const active = jobs.filter((j) => j.status === 'open');
  const counts = stageCounts(scoped);
  const path = candidatesPath(job);
  if (!scoped.length)
    return (
      <div className={job ? '' : 'pt-10'}>
        <GettingStarted jobs={jobs} job={job} />
      </div>
    );
  return (
    <>
      {!job && (
        <div className="group relative flex items-center justify-between gap-2 py-9 sm:py-10 lg:py-12">
          <div className="relative z-1">
            <h1
              aria-label="Dashboard"
              className="text-[30px] leading-[1.1] font-[650] tracking-[-.04em] sm:text-[35px] lg:text-[40px] xl:text-[48px]"
            >
              Dashboard.
              <br />
              <span className="text-ink-subtle">
                {pending.length
                  ? pending.length +
                    ' ' +
                    (pending.length === 1 ? 'résumé' : 'résumés') +
                    ' to review.'
                  : 'All caught up.'}
              </span>
            </h1>
            <div className="mt-6 flex flex-wrap items-center gap-4 sm:gap-6">
              {active.length > 0 && (
                <Link href="/upload-resumes" className="btn btn-primary min-h-11 px-5 text-sm">
                  <CloudUpload size={18} />
                  Upload résumés
                </Link>
              )}
              <Link
                href="/jobs/create"
                className="inline-flex min-h-10 items-center gap-1 font-medium text-accent-text hover:underline"
              >
                <Plus size={16} />
                Create job
              </Link>
            </div>
          </div>
          <Image
            src="/recruiter-folder.webp"
            alt=""
            width={840}
            height={647}
            unoptimized
            priority
            className="absolute top-7 right-0 w-[22%] drop-shadow-[0_14px_14px_rgba(13,50,95,.09)] max-[450px]:hidden sm:static sm:mr-[6%] sm:w-[29%] sm:max-w-[242px] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover:-translate-y-1"
          />
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)] xl:gap-6">
        <ReviewQueue key={job?.id} applications={pending} jobs={jobs} job={job} />
        <div className="grid min-w-0 gap-5 lg:gap-6">
          <Schedule
            meetings={scheduledInterviews(scoped).filter((m) => m.end > now)}
            now={now}
            titles={jobTitles(jobs)}
            job={job}
            shortlisted={counts.shortlisted}
          />
          <section className="min-w-0 rounded-[20px] bg-surface px-5 py-6 shadow-[var(--shadow-card)] sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[22px] font-[630] tracking-[-.03em]">Hiring pipeline</h2>
              <Link
                href={path}
                className="text-[13px] font-medium text-accent-text hover:underline"
              >
                {scoped.length} {scoped.length === 1 ? 'application' : 'applications'}
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line-subtle pt-4">
              {stages.map((s) => (
                <Link
                  key={s.id}
                  href={path + '?status=' + s.id}
                  className="flex items-center justify-between gap-1 text-[13px] text-ink-muted hover:text-accent-text"
                >
                  {s.label}
                  <span className="text-[15px] font-semibold text-ink">{counts[s.id]}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
