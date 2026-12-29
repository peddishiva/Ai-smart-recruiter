import { useState, type FormEvent } from 'react';
import { CalendarDays, CalendarPlus, Download, Link2, MapPin, Pencil } from 'lucide-react';
import type { ApplicationRecord, Interview } from '@/types';
import { downloadInterview } from '@/workspace/insights/downloads';
import { clockTime, dayLabel } from '@/workspace/insights/model';
import { useClock } from '@/workspace/insights/shared';
import { Dialog } from './shared';

function dateInput(timestamp: number) {
  const date = new Date(timestamp);
  return new Date(timestamp - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

type Props = {
  application: ApplicationRecord;
  jobTitle: string;
  saving: boolean;
  error?: string;
  onSave: (interview: Interview | null) => Promise<boolean>;
};

export function InterviewPanel({ application, jobTitle, saving, error, onSave }: Props) {
  const { interview, candidate } = application;
  const now = useClock();
  const [editing, setEditing] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [validation, setValidation] = useState('');
  const start = interview ? Date.parse(interview.startsAt) : 0;
  const end = start + (interview?.durationMinutes ?? 0) * 60_000;
  const future = now < start;
  const past = now >= end;
  const closed = candidate.status === 'hired' || candidate.status === 'rejected';
  const hasLink = /^https:\/\/[^\s]+$/i.test(interview?.location || '');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const local = String(data.get('start'));
    const timestamp = Date.parse(local);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now() || dateInput(timestamp) !== local) {
      setValidation('Choose a valid date and time in the future.');
      return;
    }
    const location = String(data.get('location')).trim();
    if (!location) {
      setValidation('Enter a location, phone number or meeting link.');
      return;
    }
    setValidation('');
    const saved = await onSave({
      startsAt: new Date(timestamp).toISOString(),
      durationMinutes: Number(data.get('duration')),
      location,
      notes: String(data.get('notes')).trim(),
    });
    if (saved) setEditing(false);
  }

  return (
    <section className="panel scroll-mt-24 p-5" id="interview">
      <div className="flex items-center justify-between gap-2">
        <h3 className="section-title">Interview</h3>
        {interview && now > 0 && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ${
              future
                ? 'bg-[var(--stage-interview-bg)] text-[var(--stage-interview-fg)]'
                : past
                  ? 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]'
                  : 'bg-accent-soft text-accent-text'
            }`}
          >
            {future ? 'Upcoming' : past ? 'Past' : 'In progress'}
          </span>
        )}
      </div>
      {interview && now > 0 && (
        <div className="mt-4 space-y-3 text-[13.5px] text-ink-secondary">
          <div className="flex gap-3">
            <CalendarDays size={16} className="mt-0.5 shrink-0 text-accent-text" />
            <div>
              <p className="font-semibold text-ink">{dayLabel(start)}</p>
              <p className="mt-0.5 tabular-nums">
                {clockTime(start)} – {clockTime(end)} · {interview.durationMinutes} min
              </p>
              <p className="mt-0.5 text-[11.5px] text-ink-subtle">
                {Intl.DateTimeFormat().resolvedOptions().timeZone}
              </p>
            </div>
          </div>
          <div className="flex gap-3 [overflow-wrap:anywhere]">
            {hasLink ? (
              <>
                <Link2 size={16} className="mt-0.5 shrink-0 text-accent-text" />
                <a
                  href={interview.location}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent-text hover:underline"
                >
                  {interview.location}
                </a>
              </>
            ) : (
              <>
                <MapPin size={16} className="mt-0.5 shrink-0 text-accent-text" />
                <span>{interview.location}</span>
              </>
            )}
          </div>
          {interview.notes && (
            <p className="panel-sunken p-3 text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
              {interview.notes}
            </p>
          )}
          {!past && (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
              onClick={() => downloadInterview(application, jobTitle)}
            >
              <Download size={14} />
              Add to calendar
            </button>
          )}
        </div>
      )}
      {closed ? (
        <p className="muted mt-3 text-[13px]">
          Move the application to an active stage to schedule an interview.
        </p>
      ) : editing ? (
        <form className="mt-4 space-y-3.5" onSubmit={save}>
          <div className="min-w-0">
            <label className="label" htmlFor="interview-start">
              Start date and time
            </label>
            <input
              id="interview-start"
              aria-describedby="interview-timezone"
              className="field mt-1 min-w-0 max-w-full"
              type="datetime-local"
              name="start"
              required
              min={dateInput(now)}
              defaultValue={future ? dateInput(start) : ''}
            />
            <p id="interview-timezone" className="mt-1 text-[11.5px] text-ink-subtle">
              {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </p>
          </div>
          <label className="block">
            <span className="label">Duration (minutes)</span>
            <input
              className="field mt-1"
              type="number"
              min={5}
              max={480}
              required
              name="duration"
              defaultValue={interview?.durationMinutes ?? 30}
            />
          </label>
          <label className="block">
            <span className="label">Location or meeting link</span>
            <input
              className="field mt-1"
              name="location"
              required
              maxLength={300}
              defaultValue={interview?.location ?? ''}
              placeholder="Meeting room or URL"
            />
          </label>
          <label className="block">
            <span className="label">Interview notes</span>
            <textarea
              className="field mt-1"
              rows={3}
              name="notes"
              maxLength={4000}
              defaultValue={future ? interview?.notes : ''}
              placeholder="Topics, interviewer or logistics"
            />
          </label>
          <p className="text-[12px] leading-5 text-ink-muted">
            Saving moves this application to Interview. Send the invitation separately.
            {interview && past && ' The new appointment replaces the previous one.'}
          </p>
          {validation && (
            <p className="rounded-lg bg-danger-bg px-3 py-2 text-[13px] text-danger-fg" role="alert">
              {validation}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              Save interview
            </button>
            <button
              className="btn"
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          {!interview && <p className="muted mt-1 text-[13px]">No interview scheduled.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-sm"
              disabled={saving || !now}
              onClick={() => {
                setEditing(true);
                setValidation('');
              }}
            >
              {interview && !past ? (
                <>
                  <Pencil size={13.5} />
                  Reschedule
                </>
              ) : (
                <>
                  <CalendarPlus size={13.5} />
                  Schedule interview
                </>
              )}
            </button>
            {interview && !past && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={saving}
                onClick={() => setCancel(true)}
              >
                Cancel interview
              </button>
            )}
          </div>
        </>
      )}
      {cancel && (
        <Dialog name="Cancel interview?" onClose={() => setCancel(false)}>
          <div className="space-y-5 p-5">
            <p className="muted">
              This removes the appointment and returns {candidate.name} to the shortlist. Notify
              attendees separately.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" onClick={() => setCancel(false)}>
                Keep interview
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  setCancel(false);
                  void onSave(null);
                }}
              >
                Cancel interview
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[13px] text-danger-fg"
        >
          {error}
        </p>
      )}
    </section>
  );
}
