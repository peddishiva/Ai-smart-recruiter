import Link from 'next/link';
import {
  CalendarDays,
  CalendarPlus2,
  CheckCheck,
  ChevronRight,
  Inbox,
  Plus,
  Star,
  Upload,
  UsersRound,
} from 'lucide-react';
import type { ApplicationRecord, Job } from '@/types';
import { Avatar, Match, detailUrl } from '../pipeline/shared';
import { GettingStarted } from './GettingStarted';
import {
  candidatesPath,
  clockTime,
  forRole,
  jobTitles,
  scheduledInterviews,
  stageCounts,
  type InsightsProps,
  type Meeting,
} from './model';
import { MoreLink, Pipeline, useClock } from './shared';

type Titles = Map<string, string>;

function ReviewQueue({
  applications,
  titles,
  job,
}: {
  applications: ApplicationRecord[];
  titles: Titles;
  job?: Job;
}) {
  const pending = applications
    .filter(({ candidate }) => ['new', 'reviewing'].includes(candidate.status))
    .sort(
      (a, b) =>
        b.candidate.matchScore - a.candidate.matchScore || a.createdAt.localeCompare(b.createdAt),
    );
  return (
    <section className="panel min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-4 pt-5 sm:px-6">
        <h2 className="section-title">Ready for review</h2>
        <MoreLink href={candidatesPath(job)}>All candidates</MoreLink>
      </div>
      {pending.length ? (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {pending.slice(0, 5).map((app) => {
            const { candidate } = app;
            const { requiredSkillsTotal, requiredSkillsMatched } = candidate.matchAnalysis;
            return (
              <li key={app.applicationId}>
                <Link
                  href={detailUrl(app)}
                  className="flex items-center gap-3 px-5 py-4 hover:bg-slate-50 sm:px-6"
                >
                  <div className="hidden sm:block">
                    <Avatar name={candidate.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{candidate.name}</p>
                    <p className="mt-1 truncate text-xs text-slate-600">
                      {!job && titles.get(app.jobId)}
                      {requiredSkillsTotal > 0 && (
                        <>
                          {!job && ' · '}
                          {requiredSkillsMatched}/{requiredSkillsTotal} required skills
                        </>
                      )}
                      {requiredSkillsTotal === 0 && job && app.resumeFileName}
                    </p>
                  </div>
                  <span className="sr-only">Match score</span>
                  <Match score={candidate.matchScore} />
                  <ChevronRight size={16} aria-hidden="true" className="text-slate-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 px-5 py-9 text-center">
          <CheckCheck className="text-teal-600" size={26} aria-hidden="true" />
          <p className="text-sm font-semibold">All caught up</p>
          <p className="text-sm text-slate-600">New applications will appear here for review.</p>
        </div>
      )}
    </section>
  );
}

function Upcoming({
  meetings,
  titles,
  job,
  shortlisted,
  now,
}: {
  meetings: Meeting[];
  titles: Titles;
  job?: Job;
  shortlisted: number;
  now: number;
}) {
  return (
    <section className="panel min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-4 pt-5 sm:px-6">
        <h2 className="section-title">Upcoming interviews</h2>
        <MoreLink href="/interviews">Calendar</MoreLink>
      </div>
      {now === 0 ? (
        <p className="px-5 pb-6 text-sm text-slate-600">Loading schedule…</p>
      ) : meetings.length ? (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {meetings.slice(0, 5).map(({ app, start, interview }) => (
            <li key={app.applicationId}>
              <Link
                href={detailUrl(app) + '#interview'}
                className="flex items-center gap-3 px-5 py-4 hover:bg-slate-50 sm:px-6"
              >
                <time
                  dateTime={interview.startsAt}
                  className="flex min-w-11 flex-col rounded-lg border border-slate-200 text-center"
                >
                  <span className="rounded-t-lg bg-teal-50 py-0.5 text-[10px] font-semibold uppercase text-teal-800">
                    {new Date(start).toLocaleDateString('en-US', { month: 'short' })}
                  </span>
                  <span className="font-semibold text-slate-800">{new Date(start).getDate()}</span>
                </time>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{app.candidate.name}</p>
                  <p className="mt-1 truncate text-xs text-slate-600">
                    {start <= now ? 'In progress' : clockTime(start)} ·{' '}
                    {job ? interview.durationMinutes + ' min' : titles.get(app.jobId)}
                  </p>
                </div>
                <ChevronRight size={16} aria-hidden="true" className="text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 px-5 py-9 text-center">
          <CalendarPlus2 size={25} className="text-teal-700" aria-hidden="true" />
          <p className="text-sm font-semibold">No interviews scheduled</p>
          {shortlisted ? (
            <MoreLink href={candidatesPath(job) + '?status=shortlisted'}>Review shortlist</MoreLink>
          ) : (
            <p className="max-w-[17rem] text-sm leading-6 text-slate-600">
              Schedule an interview from a candidate’s profile.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export function Dashboard({ applications, jobs, job }: InsightsProps) {
  const now = useClock();
  const scoped = forRole(applications, job?.id);
  const counts = stageCounts(scoped);
  const titles = jobTitles(jobs);
  const upcoming = scheduledInterviews(scoped).filter((item) => item.end > now);
  const activeJobs = jobs.filter((item) => item.status === 'open');
  const path = candidatesPath(job);
  const metrics = [
    {
      name: 'Applications',
      icon: UsersRound,
      value: scoped.length,
      href: path,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      name: 'New',
      icon: Inbox,
      value: counts.new,
      href: path + '?status=new',
      color: 'text-sky-700 bg-sky-50',
    },
    {
      name: 'Shortlisted',
      icon: Star,
      value: counts.shortlisted,
      href: path + '?status=shortlisted',
      color: 'text-teal-700 bg-teal-50',
    },
    {
      name: 'Interviewing',
      icon: CalendarDays,
      value: counts.interview,
      href: path + '?status=interview',
      color: 'text-violet-700 bg-violet-50',
    },
  ];

  return (
    <div className="stack">
      {!job && (
        <div className="page-heading">
          <div>
            <h1 className="page-title">Dashboard</h1>
            {jobs.length > 0 && (
              <p className="muted mt-1">
                {activeJobs.length} open {activeJobs.length === 1 ? 'job' : 'jobs'} · {jobs.length} total
              </p>
            )}
          </div>
          {scoped.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Link className="btn" href="/jobs/create">
                <Plus size={16} /> Create job
              </Link>
              {activeJobs.length > 0 && (
                <Link className="btn btn-primary" href="/upload-resumes">
                  <Upload size={16} /> Upload résumés
                </Link>
              )}
            </div>
          )}
        </div>
      )}
      {scoped.length === 0 ? (
        <GettingStarted jobs={jobs} job={job} />
      ) : (
        <>
          <div className="panel grid grid-cols-2 gap-px overflow-hidden lg:grid-cols-4">
            {metrics.map(({ name, icon: Icon, value, href, color }) => (
              <Link
                key={name}
                href={href}
                className="flex items-center gap-3 p-4 hover:bg-slate-50 sm:p-5 lg:p-6"
              >
                <span
                  className={
                    'hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex ' + color
                  }
                >
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[13px] font-medium text-slate-600">{name}</span>
                  <span className="mt-0.5 block text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                    {value}
                  </span>
                </span>
              </Link>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <ReviewQueue applications={scoped} titles={titles} job={job} />
            <Upcoming
              meetings={upcoming}
              titles={titles}
              job={job}
              now={now}
              shortlisted={counts.shortlisted}
            />
          </div>
          <Pipeline applications={scoped} job={job} link />
        </>
      )}
    </div>
  );
}
