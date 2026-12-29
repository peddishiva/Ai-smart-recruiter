import Link from 'next/link';
import { BriefcaseBusiness, Check, CircleCheckBig, Files, Plus, Upload } from 'lucide-react';
import type { Job } from '@/types';

function LayeredResumeGraphic() {
  return (
    <div aria-hidden="true" className="relative mx-auto hidden h-[230px] w-full max-w-[330px] sm:block">
      {/* Subtle radial glow */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full opacity-60 blur-2xl"
        style={{
          background: 'radial-gradient(circle, var(--accent-soft-strong) 0%, transparent 72%)',
        }}
      />
      {/* Back sheet */}
      <div className="sr-float-mid absolute top-7 left-7 h-[168px] w-[132px] -rotate-[11deg] rounded-2xl border border-accent-border/70 bg-surface/70 p-3.5 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <div className="size-7 rounded-lg bg-accent-soft" />
        <div className="mt-4 space-y-2">
          <div className="h-1.5 w-3/4 rounded-full bg-border" />
          <div className="h-1.5 w-full rounded-full bg-border-subtle" />
          <div className="h-1.5 w-5/6 rounded-full bg-border-subtle" />
          <div className="h-1.5 w-2/3 rounded-full bg-border-subtle" />
        </div>
      </div>
      {/* Primary foreground sheet */}
      <div className="sr-float-slow absolute top-3 left-[88px] h-[188px] w-[150px] rotate-[3deg] overflow-hidden rounded-2xl border border-line-strong bg-surface p-4 shadow-[inset_0_1px_0_var(--highlight),var(--shadow-hover)]">
        <div className="sr-login-scan pointer-events-none absolute inset-x-0 top-0 h-px bg-accent shadow-[0_0_10px_var(--accent)] opacity-70" />
        <div className="flex items-center gap-2.5">
          <div className="grid size-8 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent-text ring-1 ring-inset ring-accent-border">
            CV
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="h-2 w-4/5 rounded-full bg-ink/80" />
            <div className="h-1.5 w-1/2 rounded-full bg-border-strong" />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-1.5 w-full rounded-full bg-border-subtle" />
          <div className="h-1.5 w-11/12 rounded-full bg-accent-soft-strong" />
          <div className="h-1.5 w-4/5 rounded-full bg-border-subtle" />
          <div className="h-1.5 w-3/4 rounded-full bg-accent-soft-strong" />
        </div>
        <div className="mt-5 flex flex-wrap gap-1.5">
          <span className="h-4 w-11 rounded-full bg-accent-soft ring-1 ring-inset ring-accent-border" />
          <span className="h-4 w-14 rounded-full bg-surface-sunken ring-1 ring-inset ring-line-subtle" />
          <span className="h-4 w-9 rounded-full bg-accent-soft ring-1 ring-inset ring-accent-border" />
        </div>
      </div>
      {/* Floating match pill */}
      <div className="sr-float-mid absolute right-2 bottom-5 flex items-center gap-2 rounded-xl border border-accent-border bg-surface-elevated/95 px-3 py-2 shadow-[var(--shadow-float)] backdrop-blur-sm">
        <span className="grid size-6 place-items-center rounded-full bg-accent-solid text-white">
          <Check size={13} strokeWidth={2.5} />
        </span>
        <div className="leading-tight">
          <span className="block text-[11.5px] font-semibold text-ink">Evidence linked</span>
          <span className="block text-[10.5px] text-ink-muted">Skills &amp; tenure verified</span>
        </div>
      </div>
    </div>
  );
}

const steps = [
  {
    title: 'Define the job',
    icon: BriefcaseBusiness,
    detail: 'List required skills, preferred skills and experience.',
  },
  {
    title: 'Upload résumés',
    icon: Files,
    detail: 'Add a batch of PDF, Word or text files for the same role.',
  },
  {
    title: 'Review matches',
    icon: CircleCheckBig,
    detail: 'Check the evidence, shortlist people and plan interviews.',
  },
];

export function GettingStarted({ jobs, job }: { jobs: Job[]; job?: Job }) {
  const initial = jobs.length === 0;
  const open = jobs.filter((item) => item.status === 'open');
  const active = job ?? (open.length === 1 ? open[0] : undefined);
  const canUpload = !initial && (active ? active.status === 'open' : open.length > 0);
  const action = initial
    ? '/jobs/create'
    : canUpload
      ? active
        ? '/jobs/' + active.id + '/upload'
        : '/upload-resumes'
      : job
        ? '/jobs/' + job.id + '/edit'
        : '/jobs';
  const title = initial
    ? 'Start with your first job'
    : canUpload
      ? 'Find your first match'
      : 'Open a job to start screening';
  const description = initial
    ? 'Tell us what the role needs. Then upload résumés to compare each applicant against those requirements.'
    : canUpload
      ? 'Upload résumés together to see matched skills, gaps and a ranked list you can review.'
      : 'Set the job status to open before you add résumés. You can update hiring criteria on the job page.';

  return (
    <div className="panel overflow-hidden">
      <div
        className="grid items-center gap-8 border-b border-line-subtle p-6 sm:grid-cols-[1.2fr_1fr] sm:p-9 lg:px-12 lg:py-11"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at 85% 45%, var(--accent-soft) 0%, transparent 62%)',
        }}
      >
        <div className="max-w-[30rem]">
          <h2 className="text-[24px] font-[660] leading-[1.2] tracking-[-0.03em] text-ink lg:text-[30px]">
            {title}
          </h2>
          <p className="mt-3 text-[14.5px] leading-relaxed text-ink-secondary">{description}</p>
          <div className="mt-6">
            <Link href={action} className="btn btn-primary min-h-10 px-4">
              {initial ? (
                <Plus size={16} />
              ) : canUpload ? (
                <Upload size={16} />
              ) : (
                <BriefcaseBusiness size={16} />
              )}
              {initial ? 'Create job' : canUpload ? 'Upload résumés' : job ? 'Edit job' : 'Manage jobs'}
            </Link>
          </div>
        </div>
        <LayeredResumeGraphic />
      </div>
      <ol className="grid divide-y divide-line-subtle bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        {steps.map(({ title: stepTitle, icon: Icon, detail }) => (
          <li key={stepTitle} className="p-6 sm:px-7 lg:px-9">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent-text">
                <Icon size={15} aria-hidden="true" />
              </span>
              <h3 className="text-[14px] font-semibold text-ink">{stepTitle}</h3>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">{detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
