import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, m } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Columns2, FileUp, Search, Users, X } from 'lucide-react';
import type { ApplicationRecord, Job } from '@/types';
import { EASE_OUT } from '@/workspace/motion';
import { Avatar, detailUrl, Dialog, Match, Stage, stages } from './shared';
import { BatchSearch } from '../BatchSearch';

type Props = { jobs: Job[]; applications: ApplicationRecord[]; job?: Job };
const pageSize = 20;
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function Candidates(props: Props) {
  const initialQuery = useSearchParams().get('q') || '';
  return <CandidateList key={initialQuery} {...props} initialQuery={initialQuery} />;
}

function CandidateList({ jobs, applications, job, initialQuery }: Props & { initialQuery: string }) {
  const params = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const status = params.get('status') || '';
  const threshold = params.get('min') || '';
  const sort = params.get('sort') || 'highest';
  const jobId = job?.id || params.get('job') || '';
  const byId = new Map(jobs.map((item) => [item.id, item]));
  if (job) byId.set(job.id, job);

  function filter(next: Record<string, string>) {
    const url = new URL(window.location.href);
    if (!('page' in next)) url.searchParams.delete('page');
    for (const [key, value] of Object.entries(next)) {
      if (!value) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    window.history.replaceState(null, '', url);
  }

  function reset() {
    setQuery('');
    filter({ job: '', q: '', status: '', min: '', sort: '' });
  }

  const terms = query.trim().toLowerCase().split(/\s+/);
  const pool = applications.filter((item) => !job || item.jobId === job.id);
  const filtered = pool
    .filter(({ candidate: person, jobId: id, resumeFileName }) => {
      if (jobId && jobId !== id) return false;
      if (status && status !== person.status) return false;
      if (threshold && person.matchScore < Number(threshold)) return false;
      if (!query.trim()) return true;
      const text = [
        person.name,
        person.email,
        person.phone,
        person.role,
        person.location,
        resumeFileName,
        ...person.skills,
        ...person.matchAnalysis.matchedSkills,
      ]
        .join(' ')
        .toLowerCase();
      return terms.every((part) => text.includes(part));
    })
    .sort((a, b) => {
      const recent = b.createdAt.localeCompare(a.createdAt);
      switch (sort) {
        case 'newest':
          return recent;
        case 'name':
          return a.candidate.name.localeCompare(b.candidate.name);
        case 'lowest':
          return a.candidate.matchScore - b.candidate.matchScore || recent;
        default:
          return b.candidate.matchScore - a.candidate.matchScore || recent;
      }
    });
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.max(1, Math.min(pages, parseInt(params.get('page') || '1', 10) || 1));
  const start = (page - 1) * pageSize;
  const chosen = pool.filter((item) => selected.includes(item.applicationId));
  const compareJob = byId.get(chosen[0]?.jobId);
  const upload = job ? `/jobs/${job.id}/upload` : '/upload-resumes';
  const hasFilter = query || status || threshold || (!job && jobId) || sort !== 'highest';
  const canUpload = !job || job.status === 'open';

  function toggle(id: string) {
    setSelected((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );
  }

  return (
    <div className="stack">
      {!job && (
        <div className="page-heading">
          <div>
            <h1 className="page-title">Candidates</h1>
            <p className="muted mt-1">
              Search applications across jobs and compare matches for the same role.
            </p>
          </div>
          {jobs.length > 0 && (
            <Link className="btn btn-primary" href={upload}>
              <FileUp size={15} />
              Upload résumés
            </Link>
          )}
        </div>
      )}

      {!pool.length ? (
        <div className="panel flex flex-col items-center gap-3 px-5 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-text">
            <Users size={23} />
          </span>
          <h2 className="section-title">No candidates yet</h2>
          <p className="muted max-w-sm">
            {!jobs.length && !job
              ? 'Create a job to start reviewing applications.'
              : canUpload
                ? 'Upload résumés to see ranked matches and the evidence behind each score.'
                : 'Open this job to accept new résumés.'}
          </p>
          {!jobs.length && !job ? (
            <Link className="btn btn-primary mt-1" href="/jobs/create">
              Create job
            </Link>
          ) : canUpload ? (
            <Link className="btn mt-1" href={upload}>
              <FileUp size={15} />
              Upload résumés
            </Link>
          ) : (
            <Link className="btn mt-1" href={`/jobs/${job.id}/edit`}>
              Edit job
            </Link>
          )}
        </div>
      ) : (
        <section className="panel @container" aria-label="Applications">
          <div className="space-y-3.5 p-4 sm:p-5">
            <div className="page-heading">
              <h2 className="section-title flex items-center gap-2">
                Applications
                <span
                  className="rounded-full bg-surface-sunken px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-ink-muted"
                  aria-live="polite"
                >
                  {filtered.length}
                </span>
              </h2>
              {hasFilter && (
                <button
                  type="button"
                  className="text-[13px] font-medium text-accent-text hover:underline"
                  onClick={reset}
                >
                  Reset filters
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-[1_1_240px]">
                <Search
                  size={15.5}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-subtle"
                />
                <input
                  aria-label="Search candidates"
                  className="field pl-9!"
                  placeholder="Search name, email or skill"
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    if (params.has('page')) filter({});
                  }}
                />
              </label>
              {!job && (
                <select
                  aria-label="Filter by job"
                  className="field min-w-0 flex-[1_1_140px] @4xl:max-w-52"
                  value={jobId}
                  onChange={(event) => filter({ job: event.target.value })}
                >
                  <option value="">All jobs</option>
                  {jobs.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Filter by stage"
                className="field min-w-0 flex-[1_1_130px] @4xl:max-w-40"
                value={status}
                onChange={(event) => filter({ status: event.target.value })}
              >
                <option value="">All stages</option>
                {Object.entries(stages).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Minimum match score"
                className="field min-w-0 flex-[1_1_120px] @4xl:max-w-36"
                value={threshold}
                onChange={(event) => filter({ min: event.target.value })}
              >
                <option value="">All scores</option>
                {[90, 80, 70, 60, 50].map((score) => (
                  <option key={score} value={score}>
                    {score}% or higher
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort applications"
                className="field min-w-0 flex-[1_1_150px] @4xl:max-w-44"
                value={sort}
                onChange={(event) => filter({ sort: event.target.value })}
              >
                <option value="highest">Highest match</option>
                <option value="lowest">Lowest match</option>
                <option value="newest">Newest first</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>

          {job && filtered.length > 0 && (
            <BatchSearch
              key={filtered.map((a) => a.applicationId).join(',')}
              job={job}
              applications={filtered}
            />
          )}

          {!!filtered.length ? (
            <>
              <div
                className="sticky top-[64px] z-[5] hidden grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,0.85fr)_7.5rem_7.25rem_1rem] items-center gap-4 border-y border-line bg-surface-subtle px-5 py-2.5 text-[12px] font-medium text-ink-muted @2xl:grid @4xl:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,0.85fr)_7.5rem_7.25rem_6rem_1rem]"
                aria-hidden="true"
              >
                <span className="flex justify-center">
                  <Columns2 size={14} className="text-ink-subtle" />
                </span>
                <span>Candidate</span>
                <span>{job ? 'Matched skills' : 'Job'}</span>
                <span>Match</span>
                <span>Stage</span>
                <span className="hidden @4xl:block">Added</span>
              </div>
              <ul className="divide-y divide-line-subtle">
                {filtered.slice(start, start + pageSize).map((item) => {
                  const { candidate: person, applicationId: id } = item;
                  const checked = selected.includes(id);
                  const disabled =
                    !checked && (chosen.length >= 3 || (!!compareJob && item.jobId !== compareJob.id));
                  const skills = person.matchAnalysis.matchedSkills;
                  return (
                    <li
                      key={id}
                      className={`group flex items-center gap-2 px-4 transition-colors sm:px-5 ${
                        checked ? 'bg-accent-soft/60' : 'hover:bg-surface-hover'
                      }`}
                    >
                      <label
                        className="-ml-1.5 flex w-9 shrink-0 cursor-pointer justify-center py-4"
                        title="Compare up to three candidates for the same job"
                      >
                        <input
                          type="checkbox"
                          className="sr-check"
                          aria-label={`Compare ${person.name}`}
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggle(id)}
                        />
                      </label>
                      <Link
                        href={detailUrl(item)}
                        prefetch={false}
                        className="relative grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3.5 pr-6 text-[13.5px] @2xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_7.5rem_7.25rem_1rem] @2xl:gap-x-4 @2xl:pr-0 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)_7.5rem_7.25rem_6rem_1rem]"
                      >
                        <div className="col-span-2 flex min-w-0 items-center gap-3 @2xl:col-span-1">
                          <Avatar name={person.name} />
                          <div className="min-w-0">
                            <p
                              className="truncate font-semibold text-ink transition-colors group-hover:text-accent-text"
                              title={person.name}
                            >
                              {person.name}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-ink-muted">
                              {person.email || item.resumeFileName}
                            </p>
                          </div>
                        </div>
                        {job ? (
                          <span className="col-span-2 flex flex-wrap items-center gap-1.5 @2xl:col-span-1">
                            {skills.slice(0, 2).map((skill) => (
                              <span key={skill} className="chip max-w-full truncate">
                                {skill}
                              </span>
                            ))}
                            {skills.length > 2 && (
                              <span className="text-[12px] font-medium tabular-nums text-ink-subtle">
                                +{skills.length - 2}
                              </span>
                            )}
                            {!skills.length && (
                              <span className="text-[12px] text-ink-subtle">No matches found</span>
                            )}
                          </span>
                        ) : (
                          <span className="col-span-2 truncate text-[13px] text-ink-secondary @2xl:col-span-1">
                            {byId.get(item.jobId)?.title}
                          </span>
                        )}
                        <span className="justify-self-start">
                          <span className="sr-only">Match </span>
                          <Match score={person.matchScore} />
                        </span>
                        <span className="justify-self-end @2xl:justify-self-start">
                          <Stage status={person.status} />
                        </span>
                        <time
                          dateTime={item.createdAt}
                          className="hidden text-[12px] tabular-nums text-ink-muted @4xl:block"
                        >
                          {dateFormat.format(new Date(item.createdAt))}
                        </time>
                        <ChevronRight
                          size={15}
                          className="absolute right-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink @2xl:static"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle bg-surface-subtle/60 px-5 py-3.5 text-[12.5px] text-ink-muted">
                <p>Check up to three candidates for the same job to compare them.</p>
                {pages > 1 && (
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => filter({ page: String(page - 1) })}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <span>
                      {start + 1}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label="Next page"
                      disabled={page >= pages}
                      onClick={() => filter({ page: String(page + 1) })}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 border-t border-line-subtle px-5 py-14 text-center">
              <Search size={22} className="text-ink-subtle" />
              <h3 className="font-semibold text-ink">No candidates match your filters</h3>
              <button type="button" className="btn btn-sm" onClick={reset}>
                Show all candidates
              </button>
            </div>
          )}

          <AnimatePresence>
            {chosen.length > 0 && compareJob && (
              <m.div
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="sticky bottom-3 z-10 m-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-accent-border bg-surface-elevated/92 px-4 py-3 shadow-[var(--shadow-float)] backdrop-blur-md"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[12px] font-semibold tabular-nums text-accent-text">
                    {chosen.length}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold text-ink">
                      {chosen.length} selected · {compareJob.title}
                    </p>
                    {chosen.length === 1 && (
                      <p className="text-[12px] text-ink-muted">
                        Select another candidate for this job.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-sm" onClick={() => setSelected([])}>
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={chosen.length < 2}
                    onClick={() => setComparing(true)}
                  >
                    <Columns2 size={14} />
                    Compare
                  </button>
                </div>
              </m.div>
            )}
          </AnimatePresence>

          {comparing && compareJob && (
            <Comparison job={compareJob} chosen={chosen} close={() => setComparing(false)} />
          )}
        </section>
      )}
    </div>
  );
}

function Comparison({
  job,
  chosen,
  close,
}: {
  job: Job;
  chosen: ApplicationRecord[];
  close: () => void;
}) {
  return (
    <Dialog name="Compare candidates" wide onClose={close}>
      <div className="border-b border-line-subtle px-5 py-4">
        <h3 className="text-[15px] font-semibold text-ink">{job.title}</h3>
        <p className="muted mt-0.5 text-[13px]">
          A missing match means the skill wasn’t found in the résumé. Check the original before
          deciding.
        </p>
      </div>
      <div className="overflow-x-auto pb-2">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-surface-subtle">
            <tr className="border-b border-line">
              <th
                scope="col"
                className="sticky left-0 min-w-32 bg-surface-subtle p-4 text-[12px] font-medium text-ink-muted"
              >
                Criteria
              </th>
              {chosen.map((item) => (
                <th
                  scope="col"
                  key={item.applicationId}
                  className="min-w-44 p-4 [overflow-wrap:anywhere]"
                >
                  <Link
                    href={detailUrl(item)}
                    className="inline-flex items-center gap-2 font-semibold text-accent-text hover:underline"
                  >
                    <Avatar name={item.candidate.name} small />
                    <span>{item.candidate.name}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            <tr>
              <th scope="row" className="sticky left-0 bg-surface-elevated p-4 font-medium text-ink">
                Match
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td className="p-4" key={applicationId}>
                  <Match score={candidate.matchScore} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-surface-elevated p-4 font-medium text-ink">
                Stage
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td className="p-4" key={applicationId}>
                  <Stage status={candidate.status} />
                </td>
              ))}
            </tr>
            {[...job.requiredSkills, ...job.preferredSkills].map((skill, index) => (
              <tr key={index} className="hover:bg-surface-hover/50">
                <th
                  scope="row"
                  className="sticky left-0 max-w-48 bg-surface-elevated px-4 py-3 font-medium text-ink [overflow-wrap:anywhere]"
                >
                  {skill}
                  <span className="mt-0.5 block text-[11.5px] font-normal text-ink-muted">
                    {index < job.requiredSkills.length ? 'Required' : 'Preferred'}
                  </span>
                </th>
                {chosen.map(({ applicationId, candidate }) => {
                  const found = candidate.matchAnalysis.matchedSkills.some(
                    (value) => value.toLowerCase() === skill.toLowerCase(),
                  );
                  return (
                    <td key={applicationId} className="p-4">
                      {found ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-medium text-accent-text">
                          <Check size={13} />
                          Found
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-subtle">
                          <X size={13} />
                          Unverified
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <th scope="row" className="sticky left-0 bg-surface-elevated p-4 font-medium text-ink">
                Experience
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td
                  key={applicationId}
                  className="p-4 align-top text-ink-secondary [overflow-wrap:anywhere]"
                >
                  {candidate.experienceSummary || 'Unverified'}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-surface-elevated p-4 font-medium text-ink">
                Education
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td
                  key={applicationId}
                  className="p-4 align-top text-ink-secondary [overflow-wrap:anywhere]"
                >
                  {candidate.education || 'Unverified'}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-surface-elevated p-4 font-medium text-ink">
                Evidence
              </th>
              {chosen.map((item) => (
                <td key={item.applicationId} className="p-4">
                  <Link
                    className="font-medium text-accent-text hover:underline"
                    href={detailUrl(item)}
                  >
                    Review profile
                  </Link>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
