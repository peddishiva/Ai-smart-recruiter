import { Check, CircleHelp, Download, FileText } from 'lucide-react';
import type { ApplicationRecord, Candidate } from '@/types';
import { formatSize } from './shared';

export function Analysis({ candidate }: { candidate: Candidate }) {
  const { matchScore, matchAnalysis: analysis } = candidate;
  return (
    <section className="panel space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative grid size-24 shrink-0 place-items-center">
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="absolute inset-0 size-full -rotate-90 fill-none stroke-[7px]"
          >
            <circle className="stroke-slate-100" cx="50" cy="50" r="45" />
            <circle
              className="stroke-teal-600"
              cx="50"
              cy="50"
              r="45"
              strokeLinecap={matchScore ? 'round' : 'butt'}
              pathLength="100"
              strokeDasharray={`${matchScore} 100`}
            />
          </svg>
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{matchScore}%</span>
        </div>
        <div className="min-w-0 flex-[1_1_200px]">
          <h3 className="section-title">Job match</h3>
          <p className="muted mt-1.5">{analysis.summary}</p>
        </div>
      </div>

      <div className="space-y-4 border-y border-slate-100 py-5">
        {analysis.scoreBreakdown.map(({ id, label, score, maxScore, description }) => (
          <div key={id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-sm font-medium">
              <span>{label}</span>
              <span className="tabular-nums">
                {score}
                <span className="text-slate-500"> / {maxScore}</span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100" aria-hidden="true">
              <div
                className="h-full rounded-full bg-teal-600"
                style={{ width: maxScore ? `${(100 * score) / maxScore}%` : 0 }}
              />
            </div>
            <p className="text-xs leading-5 text-slate-500">{description}</p>
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <div>
          <h4 className="text-sm font-semibold">Matched skills</h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analysis.matchedSkills.map((skill) => (
              <span
                key={skill}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800"
              >
                <Check size={13} className="shrink-0" />
                {skill}
              </span>
            ))}
            {!analysis.matchedSkills.length && (
              <p className="muted">No matching skills found in the text.</p>
            )}
          </div>
        </div>
        {analysis.missingSkills.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold">Skills to verify</h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {analysis.missingSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900"
                >
                  <CircleHelp size={13} className="shrink-0" />
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {analysis.evidence.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-semibold">Résumé evidence</h4>
          <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
            {analysis.evidence.map((item) => (
              <div key={item.id} className="border-l-2 border-teal-200 pl-3">
                <p className="text-xs font-semibold text-teal-800">{item.title}</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="rounded-xl bg-slate-50 p-4">
        <h4 className="text-sm font-semibold">{analysis.recommendation.title}</h4>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          {analysis.recommendation.reason} {analysis.recommendation.nextStep}
        </p>
      </div>
    </section>
  );
}

export function Resume({ application, endpoint }: { application: ApplicationRecord; endpoint: string }) {
  const { candidate, resumeFileName, resumeFileSize, resumeText } = application;
  return (
    <section className="panel p-5 sm:p-6">
      <h3 className="section-title">Résumé</h3>
      {application.ocr && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          Read with English OCR. Verify the extracted text and contact details against the original scan.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <FileText size={21} className="shrink-0 text-teal-700" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium" title={resumeFileName}>
              {resumeFileName}
            </p>
            <p className="text-xs text-slate-500">{formatSize(resumeFileSize)}</p>
          </div>
        </div>
        <a className="btn btn-sm" href={`${endpoint}/resume`} download>
          <Download size={15} />
          Download original
        </a>
      </div>
      <dl className="mt-5 space-y-4 text-sm leading-6">
        <div>
          <dt className="font-semibold">Experience</dt>
          <dd className="text-slate-600">{candidate.experienceSummary}</dd>
        </div>
        <div>
          <dt className="font-semibold">Education</dt>
          <dd className="text-slate-600">{candidate.education}</dd>
        </div>
        {candidate.certifications && candidate.certifications.length > 0 && (
          <div>
            <dt className="font-semibold">Certifications</dt>
            <dd className="text-slate-600">{candidate.certifications.join(' · ')}</dd>
          </div>
        )}
      </dl>
      {resumeText && (
        <details className="mt-5 border-t border-slate-100 pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-teal-700">
            View extracted text
          </summary>
          <div className="mt-4 max-h-[60vh] overflow-y-auto rounded-lg bg-slate-50 p-4 text-sm leading-6 whitespace-pre-wrap text-slate-700">
            {resumeText}
          </div>
        </details>
      )}
    </section>
  );
}
