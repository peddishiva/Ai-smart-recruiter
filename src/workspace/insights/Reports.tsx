import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, ChartNoAxesColumn, Download } from 'lucide-react';
import type { ApplicationRecord } from '@/types';
import { downloadCsv } from './downloads';
import { forRole, type InsightsProps } from './model';
import { byRole, scoreGroups, skillCoverage, withinWindow } from './reportsModel';
import { Pipeline, RoleSelect, useClock } from './shared';

const ranges = ['0–19', '20–39', '40–59', '60–79', '80–100'];

function Scores({ applications }: { applications: ApplicationRecord[] }) {
  const { counts, mean } = scoreGroups(applications);
  const highest = Math.max(1, ...counts);
  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <h2 className="section-title">Match distribution</h2>
      <p className="mt-1 text-sm text-slate-600">
        Average score <strong className="font-semibold text-slate-900">{mean}%</strong>
      </p>
      <div className="relative mt-7">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-7 top-0 flex flex-col justify-between"
          aria-hidden="true"
        >
          {[1, 2, 3, 4].map((index) => (
            <div key={index} className="border-t border-dashed border-slate-200" />
          ))}
          <div className="border-t border-slate-200" />
        </div>
        <ul className="relative grid grid-cols-5 gap-1 text-center tabular-nums">
          {counts.map((count, index) => (
            <li key={ranges[index]} className="flex flex-col-reverse">
              <span className="h-7 pt-2 text-[11px] text-slate-600 sm:text-xs">
                {ranges[index]}
                <span className="sr-only"> percent match</span>
              </span>
              <div className="flex h-40 flex-col items-center justify-end">
                <span className="mb-1 text-[13px] font-semibold text-slate-800">
                  {count}
                  <span className="sr-only"> applications</span>
                </span>
                <span
                  className="w-2/3 max-w-12 rounded-t-md bg-teal-600"
                  aria-hidden="true"
                  style={{ height: count ? 'max(3px, ' + (count * 83) / highest + '%)' : 0 }}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Coverage({ applications, jobs }: InsightsProps) {
  const skills = skillCoverage(applications, jobs);
  return (
    <section className="panel min-w-0 p-5 sm:p-6">
      <h2 className="section-title">Required skill coverage</h2>
      <p className="mt-1 text-sm text-slate-600">Matches among applications requiring each skill.</p>
      {skills.length ? (
        <ul className="mt-5 max-h-56 space-y-3 overflow-y-auto pr-2">
          {skills.map(({ skill, found, required }) => (
            <li key={skill} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-4 text-[13px]">
                <span className="min-w-0 font-medium wrap-anywhere text-slate-800">{skill}</span>
                <span className="shrink-0 text-slate-600 tabular-nums">
                  {found} of {required}
                </span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-600"
                  style={{ width: (100 * found) / required + '%' }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-sm text-slate-500">These jobs have no required skills.</p>
      )}
    </section>
  );
}

function RoleTable({ applications, jobs }: InsightsProps) {
  const rows = byRole(applications, jobs);
  return (
    <section className="panel min-w-0 overflow-hidden">
      <h2 className="section-title px-5 py-5 sm:px-6">Results by job</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm whitespace-nowrap tabular-nums">
          <caption className="sr-only">Application totals, stages and average match by job</caption>
          <thead className="border-y border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              <th scope="col" className="px-6 py-3 text-left font-medium">
                Job
              </th>
              {['Applications', 'Avg. match', 'Shortlisted', 'Interviewing', 'Hired'].map((label) => (
                <th key={label} scope="col" className="px-5 py-3 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {rows.map(({ job, total, counts, mean }) => (
              <tr key={job.id}>
                <th scope="row" className="px-6 py-4 text-left font-medium">
                  <Link
                    href={'/jobs/' + job.id}
                    className="inline-flex max-w-72 items-center gap-1 text-teal-700 hover:underline"
                  >
                    <span className="truncate">{job.title}</span>
                    <ArrowUpRight className="shrink-0" size={14} />
                  </Link>
                  <p className="mt-0.5 max-w-72 truncate text-xs font-normal text-slate-600">
                    {job.location}
                  </p>
                </th>
                <td className="px-5">{total}</td>
                <td className="px-5">{mean}%</td>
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
          <Download size={16} aria-hidden="true" /> Export CSV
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
              className="text-xs leading-5 text-slate-600 sm:ml-auto sm:max-w-72 sm:text-right"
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
          <div className="grid gap-6 lg:grid-cols-2">
            <Scores applications={rows} />
            <Coverage applications={rows} jobs={jobs} />
          </div>
          <RoleTable applications={rows} jobs={jobs} />
        </>
      ) : (
        <div className="panel flex flex-col items-center px-6 py-16 text-center">
          <ChartNoAxesColumn className="mb-4 text-teal-700" size={30} aria-hidden="true" />
          <h2 className="section-title">
            {applications.length ? 'No matching applications' : 'No applications yet'}
          </h2>
          <p className="muted mt-1 mb-5">
            {applications.length
              ? 'Try a different job or application date.'
              : 'Reports appear when you upload résumés for an open job.'}
          </p>
          {applications.length ? (
            <button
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
