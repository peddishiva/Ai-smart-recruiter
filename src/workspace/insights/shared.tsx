import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { m } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { ApplicationRecord, CandidateStatus, Job } from '@/types';
import { EASE_OUT } from '../motion';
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
  const [hovered, setHovered] = useState<CandidateStatus | null>(null);
  const activeStage = hovered ? stages.find((s) => s.id === hovered) : undefined;

  return (
    <section className="panel px-5 py-5 sm:px-6" aria-label="Application stages">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <h2 className="section-title">Hiring pipeline</h2>
          {activeStage && total > 0 && (
            <span className="text-[12.5px] font-medium text-ink-muted tabular-nums">
              {activeStage.label}: {counts[activeStage.id]} (
              {Math.round((counts[activeStage.id] / total) * 100)}%)
            </span>
          )}
        </div>
        <span className="text-[13px] text-ink-muted tabular-nums">
          {total} {total === 1 ? 'application' : 'applications'}
        </span>
      </div>

      <div
        className="mt-4 mb-5 flex h-2.5 gap-[3px] overflow-hidden rounded-full bg-surface-sunken"
        aria-hidden="true"
      >
        {stages.map((stage) => {
          const count = counts[stage.id];
          if (!count) return null;
          const pct = (100 * count) / total;
          const dimmed = hovered !== null && hovered !== stage.id;
          return (
            <m.div
              key={stage.id}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1, opacity: dimmed ? 0.32 : 1 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              onMouseEnter={() => setHovered(stage.id)}
              onMouseLeave={() => setHovered(null)}
              title={`${stage.label}: ${count} (${Math.round(pct)}%)`}
              className="h-full origin-left rounded-[3px] first:rounded-l-full last:rounded-r-full transition-opacity duration-150"
              style={{
                width: `${pct}%`,
                backgroundColor: stage.dotColor,
                minWidth: '6px',
              }}
            />
          );
        })}
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {stages.map((stage) => {
          const count = counts[stage.id];
          const isHovered = hovered === stage.id;
          const inner = (
            <>
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: stage.dotColor }}
              />
              <span className="truncate text-[13px] font-medium text-ink-secondary">
                {stage.label}
              </span>
              <span className="ml-auto text-[13.5px] font-semibold tabular-nums text-ink">
                {count}
              </span>
            </>
          );
          const cellClass = `flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 transition-colors ${
            isHovered
              ? 'border-line-strong bg-surface-hover'
              : 'border-line-subtle bg-surface-subtle hover:border-line hover:bg-surface-hover'
          }`;
          return (
            <li
              key={stage.id}
              onMouseEnter={() => setHovered(stage.id)}
              onMouseLeave={() => setHovered(null)}
            >
              {link ? (
                <Link href={candidatesPath(job) + '?status=' + stage.id} className={cellClass}>
                  {inner}
                </Link>
              ) : (
                <div className={cellClass}>{inner}</div>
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
      className="group inline-flex shrink-0 items-center gap-1 py-0.5 text-[13px] font-medium text-accent-text hover:text-accent-hover"
    >
      {children}
      <ArrowUpRight
        size={14}
        aria-hidden="true"
        className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
      />
    </Link>
  );
}
