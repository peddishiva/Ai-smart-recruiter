import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { m } from 'motion/react';
import { CalendarDays, CalendarPlus2, ChevronDown, ChevronLeft, ChevronRight, Link2, MapPin } from 'lucide-react';
import { SPRING_INDICATOR } from '../motion';
import { Avatar, detailUrl } from '../pipeline/shared';
import { downloadInterview } from './downloads';
import {
  clockTime,
  dayKey,
  dayLabel,
  forRole,
  jobTitles,
  scheduledInterviews,
  type InsightsProps,
  type Meeting,
} from './model';
import { MoreLink, RoleSelect, useClock } from './shared';

type View = 'upcoming' | 'past' | 'month' | 'day';
type CalendarProps = {
  today: number;
  cursor: number;
  meetings: Meeting[];
  view: View;
  select: (timestamp: number, view: View) => void;
};

function monthLabel(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function MonthPicker({ today, cursor, meetings, view, select }: CalendarProps) {
  const grid = useRef<HTMLDivElement>(null);
  const date = new Date(cursor);
  const month = date.getMonth();
  const year = date.getFullYear();
  const at = (day: number, offset = 0) => new Date(year, month + offset, day, 12);
  const offset = (at(1).getDay() + 6) % 7;
  const slots = Math.ceil((offset + at(0, 1).getDate()) / 7) * 7;
  const counts = new Map<string, number>();
  for (const { start } of meetings) {
    const key = dayKey(start);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    const weekday = (day.getDay() + 6) % 7;
    const moves = new Map([
      ['ArrowRight', 1],
      ['ArrowLeft', -1],
      ['ArrowUp', -7],
      ['ArrowDown', 7],
      ['Home', -weekday],
      ['End', 6 - weekday],
    ]);
    const delta = moves.get(event.key);
    if (delta === undefined) return;
    event.preventDefault();
    const next = new Date(day);
    next.setDate(day.getDate() + delta);
    select(next.getTime(), 'day');
    window.requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus(),
    );
  }

  return (
    <section className="panel min-w-0 p-5" aria-label="Interview calendar">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-title" aria-live="polite">
          {monthLabel(cursor)}
        </h2>
        <div className="flex gap-1">
          <button
            type="button"
            className="grid size-8 place-items-center rounded-lg text-ink-secondary hover:bg-surface-hover hover:text-ink"
            aria-label="Previous month"
            onClick={() => select(at(1, -1).getTime(), 'month')}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="grid size-8 place-items-center rounded-lg text-ink-secondary hover:bg-surface-hover hover:text-ink"
            aria-label="Next month"
            onClick={() => select(at(1, 1).getTime(), 'month')}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-5 grid grid-cols-7 text-center text-[11.5px] font-medium text-ink-subtle"
      >
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div ref={grid} className="mt-2 grid grid-cols-7 gap-y-1">
        {Array.from({ length: slots }, (_, slot) => {
          const day = at(slot - offset + 1);
          const key = dayKey(day.getTime());
          const count = counts.get(key) ?? 0;
          const active = dayKey(cursor) === key;
          const selected = active && view === 'day';
          const current = dayKey(today) === key;
          const inMonth = day.getMonth() === month;
          const tone = selected
            ? 'bg-accent-solid font-semibold text-white shadow-xs'
            : current
              ? 'bg-accent-soft font-semibold text-accent-text ring-1 ring-inset ring-accent'
              : inMonth
                ? 'text-ink hover:bg-surface-hover'
                : 'text-ink-subtle/70 hover:bg-surface-hover hover:text-ink-muted';
          return (
            <button
              key={key}
              type="button"
              className={`relative mx-auto h-9 w-full max-w-9 rounded-[9px] text-[13px] tabular-nums transition-colors ${tone}`}
              aria-label={
                dayLabel(day.getTime()) + ', ' + count + (count === 1 ? ' interview' : ' interviews')
              }
              aria-current={current ? 'date' : undefined}
              aria-pressed={selected}
              tabIndex={active ? 0 : -1}
              onKeyDown={(event) => moveFocus(event, day)}
              onClick={() => select(day.getTime(), 'day')}
            >
              {day.getDate()}
              {count > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-[3px] left-1/2 size-1 -translate-x-1/2 rounded-full ${
                    selected ? 'bg-white' : 'bg-accent'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line-subtle pt-4">
        <span className="inline-flex items-center gap-2 text-[12px] text-ink-muted">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" /> Interview
        </span>
        <button className="btn btn-sm" type="button" onClick={() => select(today, 'day')}>
          Today
        </button>
      </div>
    </section>
  );
}

function MeetingRow({ meeting, title, now }: { meeting: Meeting; title: string; now: number }) {
  const { app, start, end, interview } = meeting;
  const current = start <= now && end > now;
  const isUrl = /^https:\/\/[^\s]+$/i.test(interview.location);
  return (
    <div className="flex flex-wrap items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-hover/50 sm:px-6">
      <div className="flex w-full items-center gap-2 text-[12px] tabular-nums text-ink-muted sm:w-24 sm:flex-col sm:items-start sm:gap-0.5">
        <time dateTime={interview.startsAt} className="text-[13.5px] font-semibold text-ink">
          {clockTime(start)}
        </time>
        <span>{interview.durationMinutes} min</span>
        {current && (
          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-accent-text">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            In progress
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="hidden pt-0.5 sm:block">
          <Avatar name={app.candidate.name} small />
        </div>
        <div className="min-w-0 flex-1">
          <Link
            href={detailUrl(app) + '#interview'}
            className="text-[14.5px] font-semibold wrap-anywhere text-ink transition-colors hover:text-accent-text"
          >
            {app.candidate.name}
          </Link>
          <p className="mt-0.5 text-[13px] wrap-anywhere text-ink-muted">{title}</p>
          {interview.location && (
            <div className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-5 wrap-anywhere text-ink-secondary">
              {isUrl ? (
                <a
                  href={interview.location}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-[12px] font-medium text-accent-text hover:border-accent"
                >
                  <Link2 size={12.5} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">{interview.location}</span>
                </a>
              ) : (
                <>
                  <MapPin className="mt-0.5 shrink-0 text-ink-subtle" size={14} aria-hidden="true" />
                  <span>{interview.location}</span>
                </>
              )}
            </div>
          )}
          {interview.notes && (
            <details className="group mt-2">
              <summary className="sr-summary inline-flex items-center gap-1 text-[12px] font-medium text-accent-text hover:underline">
                Interview notes
                <ChevronDown
                  size={13}
                  className="transition-transform duration-150 group-open:rotate-180"
                />
              </summary>
              <p className="mt-1.5 max-w-[60ch] rounded-lg border border-line-subtle bg-surface-subtle p-3 text-[13px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-ink-secondary">
                {interview.notes}
              </p>
            </details>
          )}
        </div>
      </div>
      {end > now && (
        <button
          type="button"
          className="btn btn-sm shrink-0"
          title="Download calendar file"
          aria-label={'Download calendar file for ' + app.candidate.name}
          onClick={() => downloadInterview(app, title)}
        >
          <CalendarPlus2 size={14} aria-hidden="true" /> .ics
        </button>
      )}
    </div>
  );
}

export function Interviews({ jobs, applications }: InsightsProps) {
  const now = useClock();
  const [role, setRole] = useState('');
  const [view, setView] = useState<View>('upcoming');
  const [date, setDate] = useState<number>();
  const cursor = date ?? now;
  const scoped = forRole(applications, role);
  const meetings = scheduledInterviews(scoped);
  const titles = jobTitles(jobs);
  const activeDate = dayKey(cursor);
  const visible = meetings.filter(({ start, end }) => {
    if (view === 'day') return dayKey(start) === activeDate;
    if (view === 'month') return dayKey(start).slice(0, 7) === activeDate.slice(0, 7);
    return view === 'past' ? end <= now : end > now;
  });
  if (view === 'past') visible.reverse();
  const heading = view === 'day' ? dayLabel(cursor) : view === 'month' ? monthLabel(cursor) : 'Agenda';
  const shortlist = scoped.filter((app) => app.candidate.status === 'shortlisted');
  const candidates = role ? '/jobs/' + role + '/candidates' : '/candidates';

  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">Interviews</h1>
          <p className="muted mt-1">
            {now
              ? 'All times shown in ' +
                Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ') +
                '.'
              : 'Loading local time…'}
          </p>
        </div>
        {jobs.length > 0 && <RoleSelect jobs={jobs} value={role} onChange={setRole} />}
      </div>
      {now > 0 && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(18.5rem,0.78fr)_minmax(0,1.72fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <MonthPicker
              today={now}
              cursor={cursor}
              meetings={meetings}
              view={view}
              select={(stamp, next) => {
                setDate(stamp);
                setView(next);
              }}
            />
            {shortlist.length > 0 && (
              <section className="panel p-5">
                <h2 className="section-title">Ready to schedule</h2>
                <ul className="my-3 divide-y divide-line-subtle">
                  {shortlist.slice(0, 4).map((app) => (
                    <li key={app.applicationId}>
                      <Link
                        href={detailUrl(app) + '#interview'}
                        className="group flex items-center gap-3 py-2.5 transition-colors hover:text-accent-text"
                      >
                        <Avatar name={app.candidate.name} small />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-ink group-hover:text-accent-text">
                            {app.candidate.name}
                          </p>
                          <p className="truncate text-[12px] text-ink-muted">
                            {titles.get(app.jobId)}
                          </p>
                        </div>
                        <CalendarPlus2
                          size={15.5}
                          aria-hidden="true"
                          className="shrink-0 text-accent-text"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
                <MoreLink href={candidates + '?status=shortlisted'}>View shortlist</MoreLink>
              </section>
            )}
          </div>
          <section className="panel min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <h2 className="section-title" aria-live="polite">
                {heading}
              </h2>
              <div className="relative inline-flex gap-0.5 rounded-[9px] bg-surface-sunken p-1 ring-1 ring-inset ring-line-subtle">
                {(['upcoming', 'past'] as const).map((mode) => {
                  const active = view === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      className={`relative z-10 rounded-[7px] px-3 py-1 text-[12.5px] font-medium capitalize transition-colors ${
                        active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                      }`}
                      onClick={() => {
                        setView(mode);
                        setDate(undefined);
                      }}
                    >
                      {active && (
                        <m.span
                          layoutId="interview-view-pill"
                          transition={SPRING_INDICATOR}
                          aria-hidden="true"
                          className="absolute inset-0 -z-10 rounded-[7px] bg-surface-elevated shadow-xs ring-1 ring-line-subtle"
                        />
                      )}
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>
            {visible.length ? (
              <ol className="divide-y divide-line-subtle">
                {visible.map((meeting, index) => (
                  <li key={meeting.app.applicationId}>
                    {view !== 'day' &&
                      (!index || dayKey(visible[index - 1].start) !== dayKey(meeting.start)) && (
                        <h3 className="border-y border-line-subtle bg-surface-subtle px-5 py-2 text-[12px] font-semibold text-ink-secondary sm:px-6">
                          {dayLabel(meeting.start)}
                        </h3>
                      )}
                    <MeetingRow
                      meeting={meeting}
                      title={titles.get(meeting.app.jobId) ?? ''}
                      now={now}
                    />
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex flex-col items-center gap-2.5 border-t border-line-subtle px-6 py-16 text-center">
                <span className="grid size-11 place-items-center rounded-2xl bg-surface-sunken text-ink-muted">
                  <CalendarDays size={21} aria-hidden="true" />
                </span>
                <h3 className="text-[14.5px] font-semibold text-ink">
                  {view === 'upcoming'
                    ? 'No upcoming interviews'
                    : view === 'past'
                      ? 'No past interviews'
                      : 'Nothing scheduled'}
                </h3>
                {view !== 'past' && (
                  <>
                    <p className="max-w-sm text-[13px] leading-relaxed text-ink-muted">
                      Choose a candidate and schedule an interview from their profile.
                    </p>
                    <MoreLink href={jobs.length ? candidates : '/jobs/create'}>
                      {jobs.length ? 'View candidates' : 'Create job'}
                    </MoreLink>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
