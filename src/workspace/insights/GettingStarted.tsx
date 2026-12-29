import Link from 'next/link';
import { BriefcaseBusiness, CircleCheckBig, Files, Plus, Upload } from 'lucide-react';
import type { Job } from '@/types';

function ResumeGraphic() {
  return (
    <svg
      viewBox="0 0 340 248"
      fill="none"
      aria-hidden="true"
      className="mx-auto hidden w-full max-w-[22rem] sm:block"
    >
      <ellipse
        cx="177"
        cy="122"
        rx="148"
        ry="90"
        transform="rotate(-20 177 122)"
        stroke="#96cfc3"
        strokeDasharray="4 6"
      />
      <circle cx="41" cy="131" r="4" fill="#44af9b" />
      <circle cx="245" cy="31" r="4" fill="#44af9b" />
      <g transform="rotate(-14 134 120)">
        <rect x="63" y="28" width="140" height="184" rx="12" fill="#abded2" stroke="#7bc5b5" />
        <rect x="78" y="44" width="33" height="33" rx="9" fill="#fff" fillOpacity=".7" />
        <path
          d="M79 96h96m-96 14h57m-57 14h89m-89 14h73"
          stroke="#6ebead"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(7 173 113)">
        <rect x="104" y="22" width="142" height="188" rx="12" fill="#147969" fillOpacity=".13" />
        <rect x="104" y="15" width="142" height="188" rx="12" fill="#fff" stroke="#90c7bc" />
        <circle cx="140" cy="54" r="20" fill="#daf3ed" />
        <circle cx="140" cy="49" r="6.5" fill="#288f80" />
        <path d="M128 68c1-15 23-15 24 0a19 19 0 0 1-24 0Z" fill="#288f80" />
        <path d="M174 49h50" stroke="#194c47" strokeWidth="7" strokeLinecap="round" />
        <path
          d="M174 62h31M123 94h77m-77 13h99m-99 13h54m-54 35h89m-89 14h58"
          stroke="#cddfdc"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M123 141h42" stroke="#419d8c" strokeWidth="5" strokeLinecap="round" />
      </g>
      <g strokeLinecap="round">
        <path d="M249 171l41 41" stroke="#153e3d" strokeWidth="16" />
        <circle
          cx="218"
          cy="141"
          r="47"
          fill="#d6f4ec"
          fillOpacity=".9"
          stroke="#153e3d"
          strokeWidth="7"
        />
        <circle cx="218" cy="141" r="28" fill="#097b6b" />
        <path d="m205 141 9 9 17-19" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
        <path d="M282 70v16m-8-8h16M38 63v12m-6-6h12" stroke="#43ae98" strokeWidth="3" />
      </g>
    </svg>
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
      <div className="grid items-center gap-6 bg-gradient-to-br from-[#f5fbf9] to-[#dff4ee] p-6 sm:grid-cols-[1.2fr_1fr] sm:p-8 lg:px-12 lg:py-9">
        <div className="max-w-[29rem]">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
            {initial ? 'Getting started' : 'Next step'}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 lg:text-[2rem] lg:leading-tight">
            {title}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{description}</p>
          <div className="mt-6">
            <Link href={action} className="btn btn-primary">
              {initial ? (
                <Plus size={17} />
              ) : canUpload ? (
                <Upload size={17} />
              ) : (
                <BriefcaseBusiness size={17} />
              )}
              {initial ? 'Create job' : canUpload ? 'Upload résumés' : job ? 'Edit job' : 'Manage jobs'}
            </Link>
          </div>
        </div>
        <ResumeGraphic />
      </div>
      <ol className="grid gap-6 p-6 sm:p-8 md:grid-cols-3 lg:gap-10 lg:px-12">
        {steps.map(({ title, icon: Icon, detail }) => (
          <li key={title}>
            <div className="flex items-center gap-2">
              <Icon size={18} className="shrink-0 text-teal-700" aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
            </div>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">{detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
