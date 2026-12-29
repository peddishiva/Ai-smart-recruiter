import { useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookmarkCheck,
  CalendarDays,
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
        className="inline-flex w-fit items-center gap-2 text-sm font-medium text-slate-600 hover:text-teal-700"
        href={listUrl}
      >
        <ArrowLeft size={16} />
        Back to candidates
      </Link>
      <section className="panel p-5 sm:p-6">
        <div className="page-heading">
          <div className="flex min-w-0 flex-[1_1_280px] items-center gap-4">
            <Avatar name={candidate.name} large />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                  {candidate.name}
                </h2>
                <span aria-live="polite">
                  <Stage status={candidate.status} />
                </span>
              </div>
              {candidate.role && <p className="muted mt-1">{candidate.role}</p>}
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
              <button className="btn btn-primary" onClick={() => move('shortlisted')} disabled={saving}>
                <BookmarkCheck size={16} />
                Shortlist
              </button>
            )}
          </div>
        </div>
        {problem?.area === 'status' && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {problem.message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
          <a
            href="#interview"
            className="inline-flex items-center gap-2 font-medium text-teal-700 hover:underline lg:hidden"
          >
            <CalendarDays size={16} />
            Interview
          </a>
          {candidate.email && (
            <a
              className="inline-flex items-center gap-2 hover:text-teal-700 hover:underline"
              href={`mailto:${candidate.email}`}
            >
              <Mail size={16} className="shrink-0 text-slate-400" />
              {candidate.email}
            </a>
          )}
          {candidate.phone && (
            <a
              className="inline-flex items-center gap-2 hover:text-teal-700 hover:underline"
              href={`tel:${candidate.phone.replace(/[^+\d]/g, '')}`}
            >
              <Phone size={16} className="shrink-0 text-slate-400" />
              {candidate.phone}
            </a>
          )}
          {candidate.location && candidate.location !== 'Not specified' && (
            <span className="inline-flex items-center gap-2">
              <MapPin size={16} className="shrink-0 text-slate-400" />
              {candidate.location}
            </span>
          )}
          <span className="text-slate-500">
            Added <time dateTime={current.createdAt}>{timestamp(current.createdAt, !!now)}</time>
          </span>
          <button
            className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:underline sm:ml-auto"
            aria-haspopup="dialog"
            disabled={saving}
            onClick={() => setEditingContact(true)}
          >
            <Pencil size={15} />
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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <div className="stack min-w-0">
          <Analysis candidate={candidate} />
          {semantic}
          <Resume application={current} endpoint={endpoint} />
        </div>
        <div className="stack min-w-0">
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
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">{note.length} / 4,000</span>
                <button type="submit" className="btn btn-sm" disabled={saving || !note.trim()}>
                  Add note
                </button>
              </div>
              {problem?.area === 'note' && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {problem.message}
                </p>
              )}
            </form>
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto" aria-live="polite">
              {[...notes]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((item) => (
                  <li key={item.id} className="py-4 last:pb-0">
                    <time className="text-xs text-slate-500" dateTime={item.createdAt}>
                      {timestamp(item.createdAt, !!now)}
                    </time>
                    <p className="mt-1 text-sm leading-6 whitespace-pre-wrap text-slate-700">
                      {item.text}
                    </p>
                  </li>
                ))}
            </ul>
          </section>
          {history.length > 0 && (
            <section className="panel p-5">
              <h3 className="section-title">Activity</h3>
              <ol className="mt-4 max-h-80 space-y-4 overflow-y-auto">
                {[...history]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map((item, index) => (
                    <li key={index} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-teal-600"
                      />
                      <div>
                        <p className="text-sm text-slate-700">{item.description}</p>
                        <time className="mt-0.5 text-xs text-slate-500" dateTime={item.at}>
                          {timestamp(item.at, !!now)}
                        </time>
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          )}
          <div>
            <button
              className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
              disabled={saving}
              onClick={() => setDecision('delete')}
            >
              <Trash2 size={15} />
              Delete application
            </button>
            {problem?.area === 'delete' && (
              <p role="alert" className="mt-2 text-sm text-red-700">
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
              <p className="text-sm text-amber-800">
                This also cancels the upcoming interview. Notify attendees separately.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn" onClick={() => setDecision(undefined)}>
                Cancel
              </button>
              <button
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
