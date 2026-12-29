'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  CloudUpload,
  MapPin,
  Plus,
  Search,
  Trash2,
  UsersRound,
} from 'lucide-react';
import type { Job } from '@/types';
import { api } from './api';

const statuses = ['open', 'draft', 'paused', 'closed'];
const types = ['full-time', 'part-time', 'contract', 'internship'];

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
          <p className="muted mt-1.5">
            {upload
              ? 'Each résumé will be matched against the selected job’s requirements.'
              : 'Manage job requirements and review each hiring pipeline.'}
          </p>
        </div>
        <Link className="btn btn-primary" href="/jobs/create">
          <Plus size={17} />
          Create job
        </Link>
      </div>
      {jobs.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-52 flex-1">
            <Search className="absolute top-3 left-3 text-slate-500" size={18} />
            <input
              aria-label="Search jobs"
              className="field pl-10"
              value={term}
              onChange={(e) => search(e.target.value)}
              placeholder="Search roles, skills or locations"
            />
          </div>
          {!upload && (
            <select
              aria-label="Filter by job status"
              className="field w-auto min-w-40 capitalize"
              value={status}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {!visible.length && (
        <section className="panel px-6 py-16 text-center">
          <BriefcaseBusiness size={32} className="mx-auto mb-4 text-teal-700" />
          <h2 className="section-title">
            {!jobs.length ? 'No jobs yet' : upload && !term ? 'No open jobs' : 'No jobs found'}
          </h2>
          <p className="muted mt-2">
            {!jobs.length
              ? 'Create your first role to start reviewing résumés.'
              : upload && !term
                ? 'Open an existing job or create a new role.'
                : 'Try a different search or filter.'}
          </p>
          {upload && jobs.length > 0 && !term && (
            <Link className="btn mt-4" href="/jobs">
              Manage jobs
            </Link>
          )}
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {visible.map((job) => (
          <article key={job.id} className="panel flex flex-col p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2">
              <span
                className={
                  'rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ' +
                  (job.status === 'open' ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600')
                }
              >
                {job.status}
              </span>
              <span className="flex items-center gap-1 text-xs text-slate-600">
                <UsersRound size={14} />
                {job.candidateCount} {job.candidateCount === 1 ? 'candidate' : 'candidates'}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold tracking-tight">
              <Link href={'/jobs/' + job.id + (upload ? '/upload' : '')} className="hover:text-teal-700">
                {job.title}
              </Link>
            </h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] break-all text-slate-500">
              <MapPin size={14} />
              {[job.location, job.department, job.employmentType].filter(Boolean).join(' · ')}
            </p>
            <div className="mt-5 mb-6 flex flex-wrap gap-1.5">
              {job.requiredSkills.slice(0, 4).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium break-all text-slate-700"
                >
                  {skill}
                </span>
              ))}
              {job.requiredSkills.length > 4 && (
                <span className="py-1 text-xs text-slate-500">+{job.requiredSkills.length - 4}</span>
              )}
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              {upload ? (
                <Link className="btn btn-primary" href={'/jobs/' + job.id + '/upload'}>
                  <CloudUpload size={16} />
                  Upload résumés
                </Link>
              ) : (
                <>
                  <span className="text-[13px] text-slate-600">
                    {job.shortlistedCount} shortlisted · {job.interviewCount} in interview
                  </span>
                  <Link
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline"
                    href={'/jobs/' + job.id}
                  >
                    View job
                    <ArrowRight size={15} />
                  </Link>
                </>
              )}
            </div>
          </article>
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

export function EditJob({ job }: { job?: Job }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = useRef<HTMLDialogElement>(null);
  const url = '/api/jobs' + (job ? '/' + job.id : '');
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
      confirm.current?.close();
    }
  }
  const field = (
    name: keyof Job,
    label: string,
    placeholder: string,
    required = false,
    rows = 0,
    wide = false,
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
    };
    return (
      <label className={wide ? 'sm:col-span-2' : ''}>
        <span className="label">
          {label}
          {required && (
            <span className="text-teal-700" aria-hidden="true">
              {' '}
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
    <form onSubmit={save} className="stack mx-auto max-w-[920px]">
      <div>
        <Link
          href={cancel}
          className="mb-4 inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-teal-700"
        >
          <ArrowLeft size={16} />
          {job ? 'Back to job' : 'All jobs'}
        </Link>
        <h1 className="page-title">{job ? 'Edit job' : 'Create job'}</h1>
        <p className="muted mt-2">Fields marked * are required. Open jobs can accept résumés.</p>
      </div>
      <section className="panel p-5 sm:p-7">
        <h2 className="section-title">Job details</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {field('title', 'Job title', 'Frontend developer', true)}
          <label>
            <span className="label">Status</span>
            <select name="status" className="field capitalize" defaultValue={job?.status || 'open'}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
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
              className="field capitalize"
              defaultValue={job?.employmentType || 'full-time'}
            >
              {types.map((s) => (
                <option key={s} value={s}>
                  {s}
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
        <p className="muted mt-1.5 mb-5">
          Separate skills with commas.{' '}
          {job
            ? 'Changes recalculate existing scores and keep your decisions.'
            : 'The score uses required skills, preferred skills and stated years of experience.'}
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          {field('requiredSkills', 'Required skills', 'React, TypeScript, CSS', true, 2)}
          {field('preferredSkills', 'Preferred skills', 'Node.js, PostgreSQL', false, 2)}
          {field('experienceRequirement', 'Minimum experience', '3 years')}
        </div>
      </section>
      <details
        className="panel p-5 sm:p-7"
        open={
          !!job &&
          (!!job.educationRequirement ||
            !!job.certifications.length ||
            !!job.otherCriteria.length ||
            !!job.responsibilities.length)
        }
      >
        <summary className="section-title">Additional review criteria</summary>
        <p className="muted mt-2">For manual review. These fields do not change the score.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {field('educationRequirement', 'Education', 'Degree or equivalent experience')}
          {field('certifications', 'Certifications', 'Separate with commas')}
          {field('responsibilities', 'Responsibilities', 'One per line', false, 3)}
          {field('otherCriteria', 'Other considerations', 'One per line', false, 3)}
        </div>
      </details>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {job && (
          <button
            type="button"
            className="inline-flex items-center gap-2 text-sm font-medium text-red-700 hover:underline"
            onClick={() => confirm.current?.showModal()}
          >
            <Trash2 size={16} />
            Delete job
          </button>
        )}
        <Link className="btn ml-auto" href={cancel}>
          Cancel
        </Link>
        <button disabled={busy} className="btn btn-primary">
          <Check size={17} />
          {busy ? 'Saving…' : job ? 'Save changes' : 'Create job'}
        </button>
      </div>
      {job && (
        <dialog
          ref={confirm}
          className="m-auto w-[min(92%,430px)] rounded-2xl p-6"
          aria-labelledby="delete-title"
        >
          <h2 id="delete-title" className="section-title">
            Delete {job.title}?
          </h2>
          <p className="muted my-4">
            This permanently removes the job and all {job.candidateCount} associated applications, files,
            notes and interviews.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn" onClick={() => confirm.current?.close()}>
              Keep job
            </button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
              Delete permanently
            </button>
          </div>
        </dialog>
      )}
    </form>
  );
}

export function Profile({ job }: { job: Job }) {
  const fields = [
    ['Required skills', job.requiredSkills],
    ['Preferred skills', job.preferredSkills],
    ['Minimum experience', [job.experienceRequirement]],
    ['Education', [job.educationRequirement]],
    ['Certifications', job.certifications],
    ['Responsibilities', job.responsibilities],
    ['Other considerations', job.otherCriteria],
  ] as const;
  return (
    <section className="panel p-6 sm:p-8">
      <h2 className="section-title">Job description</h2>
      <p className="mt-3 max-w-3xl leading-7 break-words whitespace-pre-wrap text-slate-600">
        {job.description}
      </p>
      <dl className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
        {fields.map(
          ([name, list]) =>
            list.some(Boolean) && (
              <div key={name} className="grid gap-2 py-4 sm:grid-cols-[200px_1fr]">
                <dt className="font-semibold">{name}</dt>
                <dd className="min-w-0 break-words text-slate-600">{list.join(' · ')}</dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}
