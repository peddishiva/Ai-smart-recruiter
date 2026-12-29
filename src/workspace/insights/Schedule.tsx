'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Job } from '@/types';
import { detailUrl } from '../pipeline/shared';
import { candidatesPath, clockTime, dayKey, dayLabel, type Meeting } from './model';

type ScheduleProps = {
  meetings: Meeting[];
  now: number;
  titles: Map<string, string>;
  job?: Job;
  shortlisted: number;
};

const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const linkStyle = 'text-[13px] font-medium text-accent-text hover:underline';

export function Schedule({ meetings, now, titles, job, shortlisted }: ScheduleProps) {
  const [filter, setFilter] = useState('');
  const days = Array.from({ length: 7 }, (_, offset) => {
    // Step through local calendar days so DST changes never duplicate or skip a date.
    const date = new Date(now);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() + offset);
    return { date, key: dayKey(date.getTime()) };
  });
  const selected = days.find(({ key }) => key === filter);
  const counts = new Map<string, number>();
  for (const { start } of meetings) {
    const key = dayKey(start);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const agenda = selected
    ? meetings.filter(({ start }) => dayKey(start) === selected.key)
    : meetings;

  return (
    <section className="min-h-[300px] min-w-0 rounded-[20px] bg-surface px-5 py-6 shadow-[var(--shadow-card)] sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[22px] leading-tight font-[630] tracking-[-0.03em]">Interviews</h2>
        <Link href="/interviews" className={`inline-flex items-center gap-0.5 py-1 ${linkStyle}`}>
          Calendar <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {!now ? (
        <p className="mt-6 text-sm text-ink-muted">Loading schedule…</p>
      ) : (
        <>
          <div className="mt-5 flex min-h-6 items-center justify-between gap-2 text-[13px]">
            <span className="font-medium text-ink-secondary">
              {selected
                ? dayLabel(selected.date.getTime())
                : shortDate.formatRange(days[0].date, days[6].date)}
            </span>
            {selected && (
              <button type="button" className={linkStyle} onClick={() => setFilter('')}>
                Show all
              </button>
            )}
          </div>
          <div
            className="-mx-1 mt-3 grid grid-cols-7"
            role="group"
            aria-label="Filter interviews by date"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setFilter('');
            }}
          >
            {days.map(({ date, key }, index) => {
              const count = counts.get(key) ?? 0;
              const active = key === selected?.key;
              const tone = active
                ? 'bg-accent-solid text-white'
                : index === 0
                  ? 'bg-accent-soft text-accent-text group-hover:bg-accent-border'
                  : 'text-ink group-hover:bg-surface-hover';
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`${dayLabel(date.getTime())}, ${count} ${count === 1 ? 'interview' : 'interviews'}`}
                  aria-pressed={active}
                  aria-current={index === 0 ? 'date' : undefined}
                  onClick={() => setFilter(active ? '' : key)}
                  className="group flex flex-col items-center gap-1 rounded-lg"
                >
                  <span className="text-xs text-ink-muted">{weekday.format(date)}</span>
                  <span
                    className={`grid size-8 place-items-center rounded-full text-[15px] font-medium tabular-nums transition-colors ${tone}`}
                  >
                    {date.getDate()}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`size-1 rounded-full ${count ? 'bg-accent' : ''}`}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-4 border-t border-line-subtle" aria-live="polite">
            {agenda.length ? (
              <ul className="divide-y divide-line-subtle">
                {agenda.slice(0, 5).map(({ app, start, interview }) => (
                  <li key={app.applicationId} className="last:[&>a]:pb-0">
                    <Link
                      href={detailUrl(app) + '#interview'}
                      className="group flex items-center gap-3 py-4"
                    >
                      <time
                        dateTime={interview.startsAt}
                        className="w-[76px] shrink-0 text-[13px] font-medium tabular-nums"
                      >
                        {clockTime(start)}
                        <span className="mt-0.5 block text-xs text-ink-muted">
                          {start <= now ? 'In progress' : shortDate.format(start)}
                        </span>
                      </time>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold group-hover:text-accent-text">
                          {app.candidate.name}
                        </p>
                        <p className="truncate text-[13px] text-ink-muted">
                          {titles.get(app.jobId)}
                        </p>
                      </div>
                      <ChevronRight size={15} className="text-ink-subtle" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex min-h-[90px] flex-col items-center justify-center gap-1 pt-3 text-center">
                <p className="text-[14px] font-medium">
                  {selected
                    ? `No interviews on ${shortDate.format(selected.date)}`
                    : 'No upcoming interviews'}
                </p>
                {shortlisted > 0 ? (
                  <Link href={candidatesPath(job) + '?status=shortlisted'} className={linkStyle}>
                    Review shortlist
                  </Link>
                ) : (
                  <p className="max-w-[28ch] text-[13px] text-ink-muted">
                    Schedule an interview from a candidate’s profile.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
