import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ApplicationRecord, Job } from '@/types';
import { candidatesPath, stageCounts, stages } from './model';

function subscribe(notify: () => void) {
  const timer = window.setInterval(notify, 15_000);
  window.addEventListener('focus', notify);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('focus', notify);
  };
}

const currentTime = () => Math.floor(Date.now() / 15_000) * 15_000;
const serverTime = () => 0;

// The browser owns local date boundaries, including on initial hydration.
export function useClock() {
  return useSyncExternalStore(subscribe, currentTime, serverTime);
}

export function RoleSelect({
  jobs,
  value,
  onChange,
}: {
  jobs: Job[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="block min-w-0 flex-1 max-sm:basis-full sm:max-w-[18rem]">
      <span className="sr-only">Filter by job</span>
      <select className="field w-full" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">All jobs</option>
        {jobs.map((job) => (
          <option key={job.id} value={job.id}>
            {job.title}
            {job.location && ' · ' + job.location}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pipeline({
  applications,
  job,
  link = false,
}: {
  applications: ApplicationRecord[];
  job?: Job;
  link?: boolean;
}) {
  const counts = stageCounts(applications);
  const total = applications.length;
  return (
    <section className="panel px-5 py-5 sm:px-6" aria-label="Application stages">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="section-title">Hiring pipeline</h2>
        <span className="text-sm text-slate-500">
          {total} {total === 1 ? 'application' : 'applications'}
        </span>
      </div>
      <div className="mb-4 mt-5 flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
        {stages.map(
          (stage) =>
            counts[stage.id] > 0 && (
              <div
                key={stage.id}
                className={stage.color}
                style={{ width: (100 * counts[stage.id]) / total + '%' }}
              />
            ),
        )}
      </div>
      <ul className="-mx-2 grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-3 xl:grid-cols-6">
        {stages.map((stage) => {
          const label = (
            <>
              <span aria-hidden="true" className={'h-2 w-2 shrink-0 rounded-full ' + stage.color} />
              <span className="text-[13px] text-slate-600">{stage.label}</span>
              <span className="ml-auto font-semibold tabular-nums text-slate-900">
                {counts[stage.id]}
              </span>
            </>
          );
          return (
            <li key={stage.id}>
              {link ? (
                <Link
                  href={candidatesPath(job) + '?status=' + stage.id}
                  className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-slate-50"
                >
                  {label}
                </Link>
              ) : (
                <div className="flex items-center gap-2 p-2">{label}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MoreLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 py-1 text-sm font-semibold text-teal-700 hover:underline"
    >
      {children} <ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  );
}
