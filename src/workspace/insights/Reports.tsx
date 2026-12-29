import Link from 'next/link';
import { useState } from 'react';
import { m } from 'motion/react';
import { ArrowUpRight, ChartNoAxesColumn, ChevronDown, Download } from 'lucide-react';
import type { ApplicationRecord } from '@/types';
import { EASE_OUT } from '../motion';
import { downloadCsv } from './downloads';
import { forRole, type InsightsProps } from './model';
import { byRole, scoreGroups, skillCoverage, withinWindow } from './reportsModel';
import { Pipeline, RoleSelect, useClock } from './shared';

const ranges = ['0–19', '20–39', '40–59', '60–79', '80–100'];
const barColors = [
  'var(--score-low)',
  'var(--score-low)',
  'var(--score-mid)',
  'var(--score-good)',
  'var(--accent)',
];

function Scores({ applications }: { applications: ApplicationRecord[] }) {
  const { counts, mean } = scoreGroups(applications);
  const highest = Math.max(1, ...counts);
  const total = applications.length;
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="section-title">Match distribution</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            Average score <strong className="font-semibold tabular-nums text-ink">{mean}%</strong>
          </p>
        </div>
        {hovered !== null && total > 0 && (
          <span className="rounded-full bg-surface-sunken px-2.5 py-1 text-[12px] font-medium tabular-nums text-ink">
            {ranges[hovered]}%: {counts[hovered]} ({Math.round((counts[hovered] / total) * 100)}%)
          </span>
        )}
      </div>
      <div className="relative mt-8">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between"
          aria-hidden="true"
        >
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="border-t border-dashed border-line-subtle" />
          ))}
          <div className="border-t border-line" />
        </div>
        <ul className="relative grid grid-cols-5 gap-2 text-center tabular-nums">
          {counts.map((count, index) => {
            const pct = count ? Math.max(4, (count * 84) / highest) : 0;
            const isHovered = hovered === index;
            return (
              <li
                key={ranges[index]}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                className="flex flex-col-reverse"
              >
                <span className="h-7 pt-2 text-[11.5px] font-medium text-ink-muted sm:text-[12px]">
                  {ranges[index]}
                  <span className="sr-only"> percent match</span>
                </span>
                <div className="flex h-44 flex-col items-center justify-end">
                  <span
                    className={`mb-1.5 text-[12.5px] font-semibold transition-colors ${
                      isHovered ? 'text-ink' : 'text-ink-secondary'
                    }`}
                  >
                    {count}
                    <span className="sr-only"> applications</span>
                  </span>
                  <div
                    className="flex w-full max-w-12 items-end justify-center"
                    style={{ height: '84%' }}
                    aria-hidden="true"
                  >
                    {count > 0 && (
                      <m.span
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1, opacity: hovered === null || isHovered ? 1 : 0.42 }}
                        transition={{ duration: 0.48, delay: index * 0.04, ease: EASE_OUT }}
                        className="block w-full origin-bottom rounded-t-[7px] transition-opacity duration-150"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: barColors[index],
                        }}
                      />
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Coverage({ applications, jobs }: InsightsProps) {
  const skills = skillCoverage(applications, jobs);
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? skills : skills.slice(0, 8);

  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="section-title">Required skill coverage</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            Matches among applications requiring each skill.
          </p>
        </div>
      </div>
      {skills.length ? (
        <>
          <ul className="mt-5 space-y-3.5">
            {visible.map(({ skill, found, required }, idx) => {
              const ratio = found / required;
              return (
                <li key={skill} className="flex flex-col gap-1.5">
                  <div className="flex justify-between gap-4 text-[13px]">
                    <span className="min-w-0 font-medium wrap-anywhere text-ink">{skill}</span>
                    <span className="shrink-0 tabular-nums text-ink-muted">
                      <strong className="font-semibold text-ink">{found}</strong> / {required}{' '}
                      <span className="text-ink-subtle">({Math.round(ratio * 100)}%)</span>
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="h-2 overflow-hidden rounded-full bg-surface-sunken"
                  >
                    <m.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: ratio }}
                      transition={{
                        duration: 0.52,
                        delay: Math.min(idx * 0.03, 0.25),
                        ease: EASE_OUT,
                      }}
                      className="h-full origin-left rounded-full bg-accent"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {skills.length > 8 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
            >
              {expanded ? 'Show fewer skills' : `Show all ${skills.length} skills`}
              <ChevronDown
                size={14}
                className={`transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </>
      ) : (
        <p className="mt-8 text-[13.5px] text-ink-muted">These jobs have no required skills.</p>
      )}
    </section>
  );
}

function RoleTable({ applications, jobs }: InsightsProps) {
  const rows = byRole(applications, jobs);
  return (
    <section className="panel min-w-0 overflow-hidden">
      <h2 className="section-title px-5 py-4 sm:px-6">Results by job</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-[13.5px] whitespace-nowrap tabular-nums">
          <caption className="sr-only">
            Application totals, stages and average match by job
          </caption>
          <thead className="border-y border-line bg-surface-subtle text-[12px] text-ink-muted">
            <tr>
              <th scope="col" className="px-6 py-3 text-left font-medium">
                Job
              </th>
              {['Applications', 'Avg. match', 'Shortlisted', 'Interviewing', 'Hired'].map(
                (label) => (
                  <th key={label} scope="col" className="px-5 py-3 font-medium">
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle text-ink-secondary">
            {rows.map(({ job, total, counts, mean }) => (
              <tr key={job.id} className="transition-colors hover:bg-surface-hover/60">
                <th scope="row" className="px-6 py-3.5 text-left font-medium">
                  <Link
                    href={'/jobs/' + job.id}
                    className="group inline-flex max-w-72 items-center gap-1 font-semibold text-ink hover:text-accent-text"
                  >
                    <span className="truncate">{job.title}</span>
                    <ArrowUpRight
                      className="shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-text"
                      size={13.5}
                    />
                  </Link>
                  {job.location && (
                    <p className="mt-0.5 max-w-72 truncate text-[12px] font-normal text-ink-muted">
                      {job.location}
                    </p>
                  )}
                </th>
                <td className="px-5 font-medium text-ink">{total}</td>
                <td className="px-5 font-semibold text-accent-text">{mean}%</td>
                <td className="px-5">{counts.shortlisted}</td>
                <td className="px-5">{counts.interview}</td>
                <td className="px-5">{counts.hired}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Reports({ applications, jobs }: InsightsProps) {
  const now = useClock();
  const [role, setRole] = useState('');
  const [days, setDays] = useState(0);
  const rows = withinWindow(forRole(applications, role), days, now);
  const open = jobs.some((job) => job.status === 'open');

  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="muted mt-1">Compare current outcomes by job and application date.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!rows.length}
          aria-describedby={rows.length ? 'export-details' : undefined}
          onClick={() => downloadCsv(rows, jobs)}
        >
          <Download size={15} aria-hidden="true" /> Export CSV
        </button>
      </div>
      {applications.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <RoleSelect jobs={jobs} value={role} onChange={setRole} />
          <label>
            <span className="sr-only">Application date</span>
            <select
              className="field w-full"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={0}>All time</option>
              {[7, 30, 90].map((value) => (
                <option key={value} value={value}>
                  Last {value} days
                </option>
              ))}
            </select>
          </label>
          {rows.length > 0 && (
            <p
              id="export-details"
              className="text-[12px] leading-5 text-ink-muted sm:ml-auto sm:max-w-72 sm:text-right"
            >
              CSV includes names, emails and matching results for {rows.length}{' '}
              {rows.length === 1 ? 'application' : 'applications'}.
            </p>
          )}
        </div>
      )}
      {rows.length ? (
        <>
          <Pipeline applications={rows} />
          <div className="grid gap-5 lg:grid-cols-2">
            <Scores applications={rows} />
            <Coverage applications={rows} jobs={jobs} />
          </div>
          <RoleTable applications={rows} jobs={jobs} />
        </>
      ) : (
        <div className="panel flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text">
            <ChartNoAxesColumn size={23} aria-hidden="true" />
          </span>
          <h2 className="section-title">
            {applications.length ? 'No matching applications' : 'No applications yet'}
          </h2>
          <p className="muted mt-1.5 mb-5">
            {applications.length
              ? 'Try a different job or application date.'
              : 'Reports appear when you upload résumés for an open job.'}
          </p>
          {applications.length ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setRole('');
                setDays(0);
              }}
            >
              Clear filters
            </button>
          ) : (
            <Link
              className="btn"
              href={open ? '/upload-resumes' : jobs.length ? '/jobs' : '/jobs/create'}
            >
              {open ? 'Upload résumés' : jobs.length ? 'Manage jobs' : 'Create job'}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
