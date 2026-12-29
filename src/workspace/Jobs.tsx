'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CloudUpload,
  MapPin,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from 'lucide-react';
import type { Job } from '@/types';
import { api } from './api';
import { Reveal } from './motion';
import { Dialog, capitalize } from './pipeline/shared';

const statuses = ['open', 'draft', 'paused', 'closed'];
const types = ['full-time', 'part-time', 'contract', 'internship'];

const statusStyle: Record<string, string> = {
  open: 'bg-accent-soft text-accent-text',
  draft: 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]',
  paused: 'bg-[var(--warn-bg)] text-[var(--warn-fg)]',
  closed: 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]',
};

export function Jobs({ jobs, upload = false }: { jobs: Job[]; upload?: boolean }) {
  const [term, search] = useState('');
  const [status, filter] = useState(upload ? 'open' : '');
  const visible = jobs.filter(
    (job) =>
      (!status || job.status === status) &&
      [job.title, job.department, job.location, ...job.requiredSkills]
        .join(' ')
        .toLowerCase()
        .includes(term.toLowerCase().trim()),
  );
  return (
    <div className="stack">
      <div className="page-heading">
        <div>
          <h1 className="page-title">{upload ? 'Choose an open job' : 'Jobs'}</h1>
          <p className="muted mt-1">
            {upload
              ? 'Each résumé will be matched against the selected job’s requirements.'
              : 'Manage job requirements and review each hiring pipeline.'}
          </p>
        </div>
        <Link className="btn btn-primary" href="/jobs/create">
          <Plus size={16} />
          Create job
        </Link>
      </div>
      {jobs.length > 0 && (
        <div className="flex flex-wrap gap-2.5">
          <div className="relative min-w-0 flex-1 basis-full sm:max-w-md sm:basis-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-subtle"
              size={16}
            />
            <input
              aria-label="Search jobs"
              className="field pl-9"
              value={term}
              onChange={(e) => search(e.target.value)}
              placeholder="Search roles, skills or locations"
            />
          </div>
          {!upload && (
            <select
              aria-label="Filter by job status"
              className="field w-full sm:w-auto sm:min-w-40"
              value={status}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {capitalize(s)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {!visible.length && (
        <section className="panel px-6 py-16 text-center">
          <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text">
            <BriefcaseBusiness size={22} />
          </span>
          <h2 className="section-title">
            {!jobs.length ? 'No jobs yet' : upload && !term ? 'No open jobs' : 'No jobs found'}
          </h2>
          <p className="muted mt-1.5">
            {!jobs.length
              ? 'Create your first role to start reviewing résumés.'
              : upload && !term
                ? 'Open an existing job or create a new role.'
                : 'Try a different search or filter.'}
          </p>
          {upload && jobs.length > 0 && !term && (
            <Link className="btn mt-5" href="/jobs">
              Manage jobs
            </Link>
          )}
        </section>
      )}
      <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {visible.map((job, idx) => (
          <Reveal key={job.id} delay={Math.min(idx * 0.035, 0.2)} y={8} className="min-w-0">
            <article className="panel panel-interactive group flex h-full min-w-0 flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-[2px] text-[12px] font-medium ${statusStyle[job.status] ?? statusStyle.closed}`}
                >
                  {job.status === 'open' && (
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                  )}
                  {capitalize(job.status)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium tabular-nums text-ink-muted">
                  <UsersRound size={14} className="text-ink-subtle" />
                  {job.candidateCount} {job.candidateCount === 1 ? 'candidate' : 'candidates'}
                </span>
              </div>
              <h2 className="mt-4 text-[18px] font-[630] leading-snug tracking-[-0.02em] text-ink">
                <Link
                  href={'/jobs/' + job.id + (upload ? '/upload' : '')}
                  className="transition-colors hover:text-accent-text"
                >
                  {job.title}
                </Link>
              </h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-muted">
                <MapPin size={13.5} className="shrink-0 text-ink-subtle" />
                <span className="truncate">
                  {[job.location, job.department, capitalize(job.employmentType)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </p>
              <div className="mt-4 mb-6 flex flex-wrap gap-1.5">
                {job.requiredSkills.slice(0, 4).map((skill) => (
                  <span key={skill} className="chip max-w-full truncate">
                    {skill}
                  </span>
                ))}
                {job.requiredSkills.length > 4 && (
                  <span className="px-1 py-0.5 text-[12px] font-medium tabular-nums text-ink-subtle">
                    +{job.requiredSkills.length - 4}
                  </span>
                )}
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-4">
                {upload ? (
                  <Link className="btn btn-primary btn-sm" href={'/jobs/' + job.id + '/upload'}>
                    <CloudUpload size={15} />
                    Upload résumés
                  </Link>
                ) : (
                  <>
                    <span className="text-[12.5px] tabular-nums text-ink-muted">
                      {job.shortlistedCount} shortlisted · {job.interviewCount} in interview
                    </span>
                    <Link
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-text hover:text-accent-hover"
                      href={'/jobs/' + job.id}
                    >
                      View job
                      <ArrowRight
                        size={14}
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                      />
                    </Link>
                  </>
                )}
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

const listFields = [
  'responsibilities',
  'requiredSkills',
  'preferredSkills',
  'certifications',
  'otherCriteria',
] as const;

function hasNumericDuration(raw: string): boolean {
  return /\d/.test(raw.trim());
}

export function EditJob({ job }: { job?: Job }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showDelete, setShowDelete] = useState(false);
  const [hasPreferred, setHasPreferred] = useState(Boolean(job?.preferredSkills.length));
  const [hasExperience, setHasExperience] = useState(
    hasNumericDuration(job?.experienceRequirement || ''),
  );
  const url = '/api/jobs' + (job ? '/' + job.id : '');

  // Exact mirror of src/server/engine/analyze.ts scoring weight allocation.
  const experienceWeight = hasExperience ? 20 : 0;
  const preferredWeight = hasPreferred ? 10 : 0;
  const requiredWeight = 100 - preferredWeight - experienceWeight;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const lists = Object.fromEntries(
      listFields.map((key) => {
        const tokens = String(fields[key] || '').split(
          key === 'responsibilities' || key === 'otherCriteria' ? /\r?\n/ : /[,\n]/,
        );
        return [key, tokens.map((t) => t.trim()).filter(Boolean)];
      }),
    );
    setBusy(true);
    setError('');
    try {
      const saved = await api<Job>(url, {
        method: job ? 'PUT' : 'POST',
        body: JSON.stringify({ ...fields, ...lists }),
      });
      router.push('/jobs/' + saved.id);
      router.refresh();
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api(url, { method: 'DELETE' });
      router.replace('/jobs');
      router.refresh();
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
      setShowDelete(false);
    }
  }

  const field = (
    name: keyof Job,
    label: string,
    placeholder: string,
    required = false,
    rows = 0,
    wide = false,
    onChange?: (val: string) => void,
  ) => {
    const initial = job?.[name];
    const value = Array.isArray(initial)
      ? initial.join(name === 'responsibilities' || name === 'otherCriteria' ? '\n' : ', ')
      : String(initial ?? '');
    const props = {
      name,
      className: 'field',
      defaultValue: value,
      placeholder,
      required,
      maxLength: name === 'title' ? 120 : rows ? 16000 : 200,
      onChange: onChange ? (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) : undefined,
    };
    return (
      <label className={wide ? 'sm:col-span-2' : ''}>
        <span className="label">
          {label}
          {required && (
            <span className="ml-0.5 text-accent-text" aria-hidden="true">
              *
            </span>
          )}
        </span>
        {rows ? <textarea {...props} rows={rows} /> : <input {...props} />}
      </label>
    );
  };
  const cancel = job ? '/jobs/' + job.id : '/jobs';

  return (
    <form onSubmit={save} className="stack mx-auto max-w-[880px]">
      <div>
        <Link
          href={cancel}
          className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-muted hover:text-accent-text"
        >
          <ArrowLeft size={15} />
          {job ? 'Back to job' : 'All jobs'}
        </Link>
        <h1 className="page-title">{job ? 'Edit job' : 'Create job'}</h1>
        <p className="muted mt-1.5">Fields marked * are required. Open jobs can accept résumés.</p>
      </div>

      <section className="panel p-5 sm:p-7">
        <h2 className="section-title">Job details</h2>
        <p className="muted mt-1 text-[13px]">Define the role context shown to your workspace.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {field('title', 'Job title', 'Frontend developer', true)}
          <label>
            <span className="label">Status</span>
            <select name="status" className="field" defaultValue={job?.status || 'open'}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {capitalize(s)}
                </option>
              ))}
            </select>
          </label>
          {field('department', 'Department', 'Engineering')}
          {field('location', 'Location', 'Hyderabad or remote')}
          <label>
            <span className="label">Employment type</span>
            <select
              name="employmentType"
              className="field"
              defaultValue={job?.employmentType || 'full-time'}
            >
              {types.map((s) => (
                <option key={s} value={s}>
                  {capitalize(s)}
                </option>
              ))}
            </select>
          </label>
          {field(
            'description',
            'Job description',
            'Describe the team, responsibilities and expected outcomes.',
            true,
            5,
            true,
          )}
        </div>
      </section>

      <section className="panel p-5 sm:p-7">
        <h2 className="section-title">Match criteria</h2>
        <p className="muted mt-1 text-[13px]">
          Separate skills with commas.{' '}
          {job
            ? 'Changes recalculate existing scores and keep your decisions.'
            : 'The score uses required skills, preferred skills and stated years of experience.'}
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {field('requiredSkills', 'Required skills', 'React, TypeScript, CSS', true, 2)}
          {field('preferredSkills', 'Preferred skills', 'Node.js, PostgreSQL', false, 2, false, (v) =>
            setHasPreferred(v.split(/[,\n]/).some((s) => s.trim().length > 0)),
          )}
          {field('experienceRequirement', 'Minimum experience', '3 years', false, 0, false, (v) =>
            setHasExperience(hasNumericDuration(v)),
          )}
        </div>

        {/* Live deterministic weight preview reflecting src/server/engine/analyze.ts */}
        <div className="panel-sunken mt-5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-medium text-ink-secondary">Scoring weight allocation</span>
            <span className="tabular-nums text-ink-muted">
              Required {requiredWeight}%
              {preferredWeight > 0 ? ` · Preferred ${preferredWeight}%` : ''}
              {experienceWeight > 0 ? ` · Experience ${experienceWeight}%` : ''}
            </span>
          </div>
          <div className="mt-2.5 flex h-2 gap-1 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${requiredWeight}%` }}
            />
            {preferredWeight > 0 && (
              <div
                className="h-full rounded-full bg-[var(--score-good)] transition-all duration-300"
                style={{ width: `${preferredWeight}%` }}
              />
            )}
            {experienceWeight > 0 && (
              <div
                className="h-full rounded-full bg-[var(--stage-interview-dot)] transition-all duration-300"
                style={{ width: `${experienceWeight}%` }}
              />
            )}
          </div>
        </div>
      </section>

      <details
        className="panel group overflow-hidden"
        open={
          !!job &&
          (!!job.educationRequirement ||
            !!job.certifications.length ||
            !!job.otherCriteria.length ||
            !!job.responsibilities.length)
        }
      >
        <summary className="sr-summary flex items-center justify-between gap-4 p-5 hover:bg-surface-hover sm:px-7">
          <div>
            <span className="section-title block">Additional review criteria</span>
            <span className="muted mt-0.5 block text-[13px]">
              For manual review. These fields do not change the score.
            </span>
          </div>
          <ChevronDown
            size={18}
            className="shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-4 border-t border-line-subtle p-5 sm:grid-cols-2 sm:p-7">
          {field('educationRequirement', 'Education', 'Degree or equivalent experience')}
          {field('certifications', 'Certifications', 'Separate with commas')}
          {field('responsibilities', 'Responsibilities', 'One per line', false, 3)}
          {field('otherCriteria', 'Other considerations', 'One per line', false, 3)}
        </div>
      </details>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-[13.5px] text-danger-fg"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        {job && (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-danger-fg hover:bg-danger-bg"
            onClick={() => setShowDelete(true)}
          >
            <Trash2 size={15} />
            Delete job
          </button>
        )}
        <Link className="btn ml-auto" href={cancel}>
          Cancel
        </Link>
        <button disabled={busy} className="btn btn-primary">
          <Check size={16} />
          {busy ? 'Saving…' : job ? 'Save changes' : 'Create job'}
        </button>
      </div>
      {job && showDelete && (
        <Dialog name={`Delete ${job.title}?`} busy={busy} onClose={() => setShowDelete(false)}>
          <div className="space-y-4 p-5">
            <p className="muted">
              This permanently removes the job and all {job.candidateCount} associated applications,
              files, notes and interviews.
            </p>
            <div className="flex justify-end gap-2.5">
              <button type="button" className="btn" onClick={() => setShowDelete(false)}>
                Keep job
              </button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
                Delete permanently
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </form>
  );
}

export function Profile({ job }: { job: Job }) {
  const fields = [
    ['Required skills', job.requiredSkills, true],
    ['Preferred skills', job.preferredSkills, true],
    ['Minimum experience', [job.experienceRequirement], false],
    ['Education', [job.educationRequirement], false],
    ['Certifications', job.certifications, true],
    ['Responsibilities', job.responsibilities, false],
    ['Other considerations', job.otherCriteria, false],
  ] as const;
  return (
    <section className="panel p-6 sm:p-8">
      <h2 className="section-title">Job description</h2>
      <p className="mt-3 max-w-[70ch] text-[14.5px] leading-7 break-words whitespace-pre-wrap text-ink-secondary">
        {job.description}
      </p>
      <dl className="mt-6 divide-y divide-line-subtle border-t border-line-subtle">
        {fields.map(
          ([name, list, asChips]) =>
            list.some(Boolean) && (
              <div key={name} className="grid gap-2 py-4 sm:grid-cols-[200px_1fr]">
                <dt className="text-[13px] font-semibold text-ink">{name}</dt>
                <dd className="min-w-0 text-[13.5px] text-ink-secondary">
                  {asChips ? (
                    <div className="flex flex-wrap gap-1.5">
                      {list.filter(Boolean).map((item) => (
                        <span key={item} className="chip">
                          {item}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="break-words">{list.filter(Boolean).join(' · ')}</span>
                  )}
                </dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}
