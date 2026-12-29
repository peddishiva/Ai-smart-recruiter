import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookmarkCheck,
  CalendarDays,
  Check,
  Copy,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react';
import type { ApplicationRecord, CandidateStatus, Interview, Job } from '@/types';
import { api } from '@/workspace/api';
import { useClock } from '@/workspace/insights/shared';
import { Analysis, Resume } from './Analysis';
import { ContactEditor, type Contact } from './ContactEditor';
import { InterviewPanel } from './InterviewPanel';
import { Avatar, Dialog, Stage, stages } from './shared';

type Props = { job: Job; application: ApplicationRecord; semantic?: ReactNode };
type Change =
  | { status: CandidateStatus }
  | { interview: Interview | null }
  | { note: string }
  | { contact: Contact };
type Problem = { area: 'status' | 'interview' | 'note' | 'contact' | 'delete'; message: string };

function timestamp(value: string, local: boolean) {
  return new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: local ? undefined : 'UTC',
  });
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      title={copied ? 'Copied' : `Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {}
      }}
      className="grid size-6 place-items-center rounded-md text-ink-subtle hover:bg-surface-hover hover:text-ink"
    >
      {copied ? <Check size={12.5} className="text-accent-text" /> : <Copy size={12.5} />}
    </button>
  );
}

export function CandidateDetail(props: Props) {
  return <Review key={props.application.applicationId} {...props} />;
}

function Review({ application, job, semantic }: Props) {
  const router = useRouter();
  const now = useClock();
  const [saved, setSaved] = useState<ApplicationRecord>();
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [editingContact, setEditingContact] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [decision, setDecision] = useState<'delete' | CandidateStatus>();
  const current = saved && saved.updatedAt >= application.updatedAt ? saved : application;
  const { candidate, notes, history, interview } = current;
  const endpoint = `/api/jobs/${job.id}/applications/${current.applicationId}`;
  const listUrl = `/jobs/${job.id}/candidates`;
  const scheduled = interview && Date.parse(interview.startsAt) > now;
  const canShortlist = candidate.status === 'new' || candidate.status === 'reviewing';

  async function change(input: Change) {
    if (saving) return false;
    setSaving(true);
    setProblem(undefined);
    try {
      const record = await api<ApplicationRecord>(endpoint, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
      setSaved(record);
      router.refresh();
      return true;
    } catch (error) {
      setProblem({
        area:
          'note' in input
            ? 'note'
            : 'interview' in input
              ? 'interview'
              : 'contact' in input
                ? 'contact'
                : 'status',
        message: error instanceof Error ? error.message : 'Could not save changes. Please retry.',
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setProblem(undefined);
    try {
      await api(endpoint, { method: 'DELETE' });
      router.replace(listUrl);
      router.refresh();
    } catch (error) {
      setProblem({
        area: 'delete',
        message:
          error instanceof Error ? error.message : 'Could not delete this application. Please retry.',
      });
      setSaving(false);
    }
  }

  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (note.trim() && (await change({ note: note.trim() }))) setNote('');
  }

  function move(status: CandidateStatus) {
    if (!status || status === candidate.status) return;
    if (scheduled || status === 'rejected' || status === 'hired') setDecision(status);
    else void change({ status });
  }

  return (
    <div className="stack [overflow-wrap:anywhere]">
      <Link
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-accent-text"
        href={listUrl}
      >
        <ArrowLeft size={15} />
        Back to candidates
      </Link>

      <section className="panel p-5 sm:p-6">
        <div className="page-heading">
          <div className="flex min-w-0 flex-[1_1_280px] items-center gap-4">
            <Avatar name={candidate.name} large />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[22px] font-[650] tracking-[-0.025em] text-ink sm:text-[24px]">
                  {candidate.name}
                </h2>
                <span aria-live="polite">
                  <Stage status={candidate.status} />
                </span>
              </div>
              {candidate.role && (
                <p className="muted mt-0.5 text-[13.5px]">{candidate.role}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Change stage"
              className="field w-auto!"
              value=""
              disabled={saving}
              onChange={(event) => move(event.target.value as CandidateStatus)}
            >
              <option value="" disabled>
                Change stage
              </option>
              {Object.entries(stages).map(
                ([value, label]) =>
                  value !== 'interview' &&
                  value !== candidate.status && (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
              )}
            </select>
            {canShortlist && (
              <button
                className="btn btn-primary"
                onClick={() => move('shortlisted')}
                disabled={saving}
              >
                <BookmarkCheck size={15} />
                Shortlist
              </button>
            )}
          </div>
        </div>
        {problem?.area === 'status' && (
          <p role="alert" className="mt-3 text-[13px] text-danger-fg">
            {problem.message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-line-subtle pt-4 text-[13px] text-ink-secondary">
          <a
            href="#interview"
            className="inline-flex items-center gap-1.5 font-medium text-accent-text hover:underline lg:hidden"
          >
            <CalendarDays size={15} />
            Interview
          </a>
          {candidate.email && (
            <span className="inline-flex items-center gap-1">
              <a
                className="inline-flex items-center gap-1.5 hover:text-accent-text hover:underline"
                href={`mailto:${candidate.email}`}
              >
                <Mail size={14.5} className="shrink-0 text-ink-subtle" />
                {candidate.email}
              </a>
              <CopyButton value={candidate.email} label="email" />
            </span>
          )}
          {candidate.phone && (
            <span className="inline-flex items-center gap-1">
              <a
                className="inline-flex items-center gap-1.5 tabular-nums hover:text-accent-text hover:underline"
                href={`tel:${candidate.phone.replace(/[^+\d]/g, '')}`}
              >
                <Phone size={14.5} className="shrink-0 text-ink-subtle" />
                {candidate.phone}
              </a>
              <CopyButton value={candidate.phone} label="phone" />
            </span>
          )}
          {candidate.location && candidate.location !== 'Not specified' && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14.5} className="shrink-0 text-ink-subtle" />
              {candidate.location}
            </span>
          )}
          <span className="text-[12.5px] text-ink-muted">
            Added <time dateTime={current.createdAt}>{timestamp(current.createdAt, !!now)}</time>
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 font-medium text-accent-text hover:underline sm:ml-auto"
            aria-haspopup="dialog"
            disabled={saving}
            onClick={() => setEditingContact(true)}
          >
            <Pencil size={14} />
            Edit contact
          </button>
        </div>
      </section>

      {editingContact && (
        <ContactEditor
          candidate={candidate}
          saving={saving}
          error={problem?.area === 'contact' ? problem.message : undefined}
          onSave={(contact) => change({ contact })}
          onClose={() => {
            setEditingContact(false);
            if (problem?.area === 'contact') setProblem(undefined);
          }}
        />
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(310px,1fr)]">
        <div className="stack min-w-0">
          <Analysis candidate={candidate} />
          {semantic}
          <Resume application={current} endpoint={endpoint} />
        </div>
        <div className="stack min-w-0 lg:sticky lg:top-[84px]">
          <InterviewPanel
            application={current}
            jobTitle={job.title}
            saving={saving}
            error={problem?.area === 'interview' ? problem.message : undefined}
            onSave={(value) => change({ interview: value })}
          />
          <section className="panel p-5">
            <h3 className="section-title">Recruiter notes</h3>
            <form className="mt-3" onSubmit={addNote}>
              <textarea
                className="field"
                placeholder="Record interview feedback or follow-up questions…"
                aria-label="Recruiter note"
                rows={3}
                maxLength={4000}
                disabled={saving}
                required
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11.5px] tabular-nums text-ink-subtle">
                  {note.length.toLocaleString()} / 4,000
                </span>
                <button type="submit" className="btn btn-sm" disabled={saving || !note.trim()}>
                  Add note
                </button>
              </div>
              {problem?.area === 'note' && (
                <p role="alert" className="mt-3 text-[13px] text-danger-fg">
                  {problem.message}
                </p>
              )}
            </form>
            {notes.length > 0 && (
              <ul className="mt-3 max-h-96 divide-y divide-line-subtle overflow-y-auto" aria-live="polite">
                {[...notes]
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .map((item) => (
                    <li key={item.id} className="py-3.5 last:pb-0">
                      <time
                        className="text-[11.5px] tabular-nums text-ink-subtle"
                        dateTime={item.createdAt}
                      >
                        {timestamp(item.createdAt, !!now)}
                      </time>
                      <p className="mt-1 text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-secondary">
                        {item.text}
                      </p>
                    </li>
                  ))}
              </ul>
            )}
          </section>
          {history.length > 0 && (
            <section className="panel p-5">
              <h3 className="section-title">Activity</h3>
              <ol className="relative mt-4 max-h-80 space-y-4 overflow-y-auto pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5.5px] before:w-px before:bg-line">
                {[...history]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map((item, index) => (
                    <li key={index} className="relative">
                      <span
                        aria-hidden="true"
                        className={`absolute top-1.5 -left-5 size-[12px] rounded-full border-2 border-surface ${
                          index === 0 ? 'bg-accent' : 'bg-line-strong'
                        }`}
                      />
                      <p className="text-[13px] text-ink-secondary">{item.description}</p>
                      <time
                        className="mt-0.5 block text-[11.5px] tabular-nums text-ink-subtle"
                        dateTime={item.at}
                      >
                        {timestamp(item.at, !!now)}
                      </time>
                    </li>
                  ))}
              </ol>
            </section>
          )}
          <div>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-danger-fg hover:bg-danger-bg"
              disabled={saving}
              onClick={() => setDecision('delete')}
            >
              <Trash2 size={14.5} />
              Delete application
            </button>
            {problem?.area === 'delete' && (
              <p role="alert" className="mt-2 text-[13px] text-danger-fg">
                {problem.message}
              </p>
            )}
          </div>
        </div>
      </div>

      {decision && (
        <Dialog
          name={decision === 'delete' ? 'Delete application?' : `Move to ${stages[decision]}?`}
          onClose={() => setDecision(undefined)}
        >
          <div className="space-y-4 p-5">
            <p className="muted">
              {decision === 'delete'
                ? `This permanently removes ${candidate.name}’s application for ${job.title}, including the résumé, interview and notes.`
                : `This changes ${candidate.name}’s stage for ${job.title} to ${stages[decision]}.`}
            </p>
            {scheduled && (
              <p className="rounded-lg bg-[var(--warn-bg)] px-3 py-2 text-[13px] text-[var(--warn-fg)]">
                This also cancels the upcoming interview. Notify attendees separately.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn" onClick={() => setDecision(undefined)}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${decision === 'delete' || decision === 'rejected' ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  setDecision(undefined);
                  if (decision === 'delete') void remove();
                  else void change({ status: decision });
                }}
              >
                {decision === 'delete' ? 'Delete permanently' : `Move to ${stages[decision]}`}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
