import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, ChevronLeft, ChevronRight, Columns2, FileUp, Search, Users, X } from 'lucide-react';
import type { ApplicationRecord, Job } from '@/types';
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
  // A new workspace search can arrive while this route is already open.
  // Keep edits made inside the list local until the next workspace search.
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
              <FileUp size={16} />
              Upload résumés
            </Link>
          )}
        </div>
      )}

      {!pool.length ? (
        <div className="panel flex flex-col items-center gap-3 px-5 py-16 text-center">
          <span className="rounded-2xl bg-teal-50 p-4 text-teal-700">
            <Users size={26} />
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
            <Link className="btn btn-primary" href="/jobs/create">
              Create job
            </Link>
          ) : canUpload ? (
            <Link className="btn" href={upload}>
              <FileUp size={16} />
              Upload résumés
            </Link>
          ) : (
            <Link className="btn" href={`/jobs/${job.id}/edit`}>
              Edit job
            </Link>
          )}
        </div>
      ) : (
        <section className="panel @container" aria-label="Applications">
          <div className="space-y-4 p-4 sm:p-5">
            <div className="page-heading">
              <h2 className="section-title">
                Applications{' '}
                <span
                  className="ml-1 rounded-md bg-slate-100 px-2 py-1 text-sm font-medium text-slate-600"
                  aria-live="polite"
                >
                  {filtered.length}
                </span>
              </h2>
              {hasFilter && (
                <button className="text-sm font-semibold text-teal-700 hover:underline" onClick={reset}>
                  Reset filters
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-0 flex-[1_1_250px]">
                <Search
                  size={17}
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                />
                <input
                  aria-label="Search candidates"
                  className="field pl-10!"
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
                  className="field min-w-0 flex-[1_1_145px] @4xl:max-w-52"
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
                className="field min-w-0 flex-[1_1_135px] @4xl:max-w-40"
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
                className="field min-w-0 flex-[1_1_122px] @4xl:max-w-36"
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
                className="field min-w-0 flex-[1_1_155px] @4xl:max-w-44"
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
                className="hidden grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,0.8fr)_7rem_7rem_1rem] items-center gap-4 border-y border-slate-200 bg-slate-50/80 px-5 py-3 text-xs font-medium text-slate-500 @2xl:grid @4xl:grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,0.8fr)_7rem_7rem_6rem_1rem]"
                aria-hidden="true"
              >
                <Columns2 size={15} />
                <span>Candidate</span>
                <span>{job ? 'Matched skills' : 'Job'}</span>
                <span>Match</span>
                <span>Stage</span>
                <span className="hidden @4xl:block">Added</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {filtered.slice(start, start + pageSize).map((item) => {
                  const { candidate: person, applicationId: id } = item;
                  const checked = selected.includes(id);
                  const disabled =
                    !checked && (chosen.length >= 3 || (!!compareJob && item.jobId !== compareJob.id));
                  const skills = person.matchAnalysis.matchedSkills;
                  return (
                    <li
                      key={id}
                      className={`flex items-center gap-2 px-4 hover:bg-slate-50 sm:px-5 ${checked ? 'bg-teal-50/60' : ''}`}
                    >
                      <label
                        className="-ml-2 flex w-9 shrink-0 justify-center py-4"
                        title="Compare up to three candidates for the same job"
                      >
                        <input
                          type="checkbox"
                          className="size-4 cursor-pointer accent-teal-700 disabled:cursor-not-allowed"
                          aria-label={`Compare ${person.name}`}
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggle(id)}
                        />
                      </label>
                      <Link
                        href={detailUrl(item)}
                        prefetch={false}
                        className="relative grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-4 pr-6 text-sm @2xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_7rem_7rem_1rem] @2xl:gap-x-4 @2xl:pr-0 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_7rem_7rem_6rem_1rem]"
                      >
                        <div className="col-span-2 flex min-w-0 items-center gap-3 @2xl:col-span-1">
                          <Avatar name={person.name} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900" title={person.name}>
                              {person.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {person.email || item.resumeFileName}
                            </p>
                          </div>
                        </div>
                        {job ? (
                          <span className="col-span-2 flex flex-wrap items-center gap-1.5 @2xl:col-span-1">
                            {skills.slice(0, 2).map((skill) => (
                              <span
                                key={skill}
                                className="truncate rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
                              >
                                {skill}
                              </span>
                            ))}
                            {skills.length > 2 && (
                              <span className="text-xs text-slate-500">+{skills.length - 2}</span>
                            )}
                            {!skills.length && (
                              <span className="text-xs text-slate-500">No matches found</span>
                            )}
                          </span>
                        ) : (
                          <span className="col-span-2 truncate text-slate-600 @2xl:col-span-1">
                            {byId.get(item.jobId)?.title}
                          </span>
                        )}
                        <span>
                          <span className="sr-only">Match </span>
                          <Match score={person.matchScore} />
                        </span>
                        <Stage status={person.status} />
                        <time
                          dateTime={item.createdAt}
                          className="hidden text-xs text-slate-500 @4xl:block"
                        >
                          {dateFormat.format(new Date(item.createdAt))}
                        </time>
                        <ChevronRight
                          size={17}
                          className="absolute right-0 text-slate-400 @2xl:static"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
                <p>Check up to three candidates for the same job to compare them.</p>
                {pages > 1 && (
                  <div className="flex items-center gap-3">
                    <button
                      className="btn btn-sm"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => filter({ page: String(page - 1) })}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    {start + 1}–{Math.min(start + pageSize, filtered.length)} of {filtered.length}
                    <button
                      className="btn btn-sm"
                      aria-label="Next page"
                      disabled={page >= pages}
                      onClick={() => filter({ page: String(page + 1) })}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 border-t border-slate-100 px-5 py-14 text-center">
              <Search size={24} className="text-slate-400" />
              <h3 className="font-semibold">No candidates match your filters</h3>
              <button className="btn btn-sm" onClick={reset}>
                Show all candidates
              </button>
            </div>
          )}
          {chosen.length > 0 && compareJob && (
            <div className="sticky bottom-2 z-10 m-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-white px-4 py-3 shadow-lg">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {chosen.length} selected · {compareJob.title}
                </p>
                {chosen.length === 1 && (
                  <p className="text-xs text-slate-500">Select another candidate for this job.</p>
                )}
              </div>
              <div className="flex gap-2">
                <button className="btn btn-sm" onClick={() => setSelected([])}>
                  Clear
                </button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={chosen.length < 2}
                  onClick={() => setComparing(true)}
                >
                  <Columns2 size={15} />
                  Compare
                </button>
              </div>
            </div>
          )}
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
      <div className="p-5">
        <h3 className="font-semibold">{job.title}</h3>
        <p className="muted mt-1">
          A missing match means the skill wasn’t found in the résumé. Check the original before deciding.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th
                scope="col"
                className="sticky left-0 min-w-28 bg-slate-50 p-4 text-xs font-medium text-slate-500"
              >
                Criteria
              </th>
              {chosen.map((item) => (
                <th
                  scope="col"
                  key={item.applicationId}
                  className="min-w-44 p-4 [overflow-wrap:anywhere]"
                >
                  <Link href={detailUrl(item)} className="font-semibold text-teal-700 hover:underline">
                    {item.candidate.name}
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-4 font-medium">
                Match
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td className="p-4" key={applicationId}>
                  <Match score={candidate.matchScore} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-4 font-medium">
                Stage
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td className="p-4" key={applicationId}>
                  <Stage status={candidate.status} />
                </td>
              ))}
            </tr>
            {[...job.requiredSkills, ...job.preferredSkills].map((skill, index) => (
              <tr key={index}>
                <th
                  scope="row"
                  className="sticky left-0 max-w-44 bg-white px-4 py-3 font-medium [overflow-wrap:anywhere]"
                >
                  {skill}
                  <span className="block text-xs font-normal text-slate-500">
                    {index < job.requiredSkills.length ? 'Required' : 'Preferred'}
                  </span>
                </th>
                {chosen.map(({ applicationId, candidate }) => (
                  <td key={applicationId} className="p-4">
                    {candidate.matchAnalysis.matchedSkills.some(
                      (value) => value.toLowerCase() === skill.toLowerCase(),
                    ) ? (
                      <span className="inline-flex items-center gap-1 text-teal-700">
                        <Check size={16} />
                        Found
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <X size={16} />
                        Unverified
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-4 font-medium">
                Experience
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td
                  key={applicationId}
                  className="p-4 align-top text-slate-600 [overflow-wrap:anywhere]"
                >
                  {candidate.experienceSummary || 'Unverified'}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-4 font-medium">
                Education
              </th>
              {chosen.map(({ applicationId, candidate }) => (
                <td
                  key={applicationId}
                  className="p-4 align-top text-slate-600 [overflow-wrap:anywhere]"
                >
                  {candidate.education || 'Unverified'}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-4 font-medium">
                Evidence
              </th>
              {chosen.map((item) => (
                <td key={item.applicationId} className="p-4">
                  <Link className="font-medium text-teal-700 hover:underline" href={detailUrl(item)}>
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
