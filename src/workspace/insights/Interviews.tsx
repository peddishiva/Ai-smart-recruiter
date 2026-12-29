import Link from 'next/link';
import { useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, CalendarPlus2, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { detailUrl } from '../pipeline/shared';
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
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Previous month"
            onClick={() => select(at(1, -1).getTime(), 'month')}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            className="rounded-lg p-2 hover:bg-slate-100"
            aria-label="Next month"
            onClick={() => select(at(1, 1).getTime(), 'month')}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mt-5 grid grid-cols-7 text-center text-xs font-medium text-slate-500"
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
          const tone = selected
            ? 'bg-teal-700 text-white'
            : current
              ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600'
              : day.getMonth() === month
                ? 'text-slate-800 hover:bg-slate-100'
                : 'text-slate-500 hover:bg-slate-100';
          return (
            <button
              key={key}
              type="button"
              className={'relative mx-auto h-9 w-full max-w-9 rounded-lg text-sm tabular-nums ' + tone}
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
                  className={
                    'absolute bottom-[3px] left-1/2 size-1 -translate-x-1/2 rounded-full ' +
                    (selected ? 'bg-white' : 'bg-teal-600')
                  }
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <span className="inline-flex items-center gap-2 text-xs text-slate-600">
          <span className="size-1.5 rounded-full bg-teal-600" aria-hidden="true" /> Interview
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
  return (
    <div className="flex flex-wrap items-start gap-3 px-5 py-5 sm:px-6">
      <div className="flex w-full items-center gap-2 text-xs text-slate-600 tabular-nums sm:w-24 sm:flex-col sm:items-start sm:gap-1">
        <time dateTime={interview.startsAt} className="text-sm font-semibold text-slate-900">
          {clockTime(start)}
        </time>
        <span>{interview.durationMinutes} min</span>
        {current && <span className="font-semibold text-teal-700">In progress</span>}
      </div>
      <div className="min-w-0 flex-1">
        <Link
          href={detailUrl(app) + '#interview'}
          className="text-[15px] font-semibold wrap-anywhere text-teal-800 hover:underline"
        >
          {app.candidate.name}
        </Link>
        <p className="mt-0.5 text-sm wrap-anywhere text-slate-600">{title}</p>
        {interview.location && (
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 wrap-anywhere text-slate-600">
            <MapPin className="mt-0.5 shrink-0" size={14} aria-hidden="true" />
            {/^https:\/\/[^\s]+$/i.test(interview.location) ? (
              <a
                href={interview.location}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-700 hover:underline"
              >
                {interview.location}
              </a>
            ) : (
              interview.location
            )}
          </p>
        )}
        {interview.notes && (
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-medium text-teal-700">
              Interview notes
            </summary>
            <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere text-slate-600">
              {interview.notes}
            </p>
          </details>
        )}
      </div>
      {end > now && (
        <button
          type="button"
          className="btn btn-sm"
          title="Download calendar file"
          aria-label={'Download calendar file for ' + app.candidate.name}
          onClick={() => downloadInterview(app, title)}
        >
          <CalendarPlus2 size={15} aria-hidden="true" /> .ics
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
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.7fr)]">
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
                <ul className="mb-2 mt-3">
                  {shortlist.slice(0, 3).map((app) => (
                    <li key={app.applicationId}>
                      <Link
                        href={detailUrl(app) + '#interview'}
                        className="flex items-center justify-between gap-3 py-2 hover:text-teal-800"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{app.candidate.name}</p>
                          <p className="truncate text-xs text-slate-600">{titles.get(app.jobId)}</p>
                        </div>
                        <CalendarPlus2 size={17} aria-hidden="true" className="shrink-0 text-teal-700" />
                      </Link>
                    </li>
                  ))}
                </ul>
                <MoreLink href={candidates + '?status=shortlisted'}>View shortlist</MoreLink>
              </section>
            )}
          </div>
          <section className="panel min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
              <h2 className="section-title" aria-live="polite">
                {heading}
              </h2>
              <div className="inline-flex gap-1 rounded-lg bg-slate-100 p-1">
                {(['upcoming', 'past'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={view === mode}
                    className={
                      'rounded-md px-3 py-1.5 text-[13px] font-medium capitalize ' +
                      (view === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:bg-white/75')
                    }
                    onClick={() => {
                      setView(mode);
                      setDate(undefined);
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
            {visible.length ? (
              <ol className="divide-y divide-slate-100">
                {visible.map((meeting, index) => (
                  <li key={meeting.app.applicationId}>
                    {view !== 'day' &&
                      (!index || dayKey(visible[index - 1].start) !== dayKey(meeting.start)) && (
                        <h3 className="border-y border-slate-100 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-600 sm:px-6">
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
              <div className="flex flex-col items-center gap-3 border-t border-slate-100 px-6 py-14 text-center">
                <CalendarDays className="text-teal-700" size={28} aria-hidden="true" />
                <h3 className="font-semibold">
                  {view === 'upcoming'
                    ? 'No upcoming interviews'
                    : view === 'past'
                      ? 'No past interviews'
                      : 'Nothing scheduled'}
                </h3>
                {view !== 'past' && (
                  <>
                    <p className="max-w-sm text-sm leading-6 text-slate-600">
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
