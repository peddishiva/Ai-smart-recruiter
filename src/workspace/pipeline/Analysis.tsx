'use client';
import { useState } from 'react';
import { m } from 'motion/react';
import { Check, ChevronDown, CircleHelp, Download, FileText } from 'lucide-react';
import type { ApplicationRecord, Candidate, ScoreBreakdownCategory } from '@/types';
import { EASE_OUT } from '@/workspace/motion';
import { formatSize, MatchRing, scoreLabel } from './shared';

const breakdownTone: Record<ScoreBreakdownCategory, string> = {
  skills: 'var(--accent)',
  preferred: 'var(--score-good)',
  experience: 'var(--stage-interview-dot)',
  education: 'var(--score-mid)',
  domain: 'var(--info-dot)',
  delivery: 'var(--accent)',
};

export function Analysis({ candidate }: { candidate: Candidate }) {
  const { matchScore, matchAnalysis: analysis } = candidate;
  const [selectedSkill, setSelectedSkill] = useState<string | null>(null);
  const [showAllEvidence, setShowAllEvidence] = useState(false);

  const evidenceItems = analysis.evidence;
  const activeEvidenceId = selectedSkill
    ? evidenceItems.find(
        (item) => item.title.trim().toLowerCase() === selectedSkill.trim().toLowerCase(),
      )?.id
    : undefined;

  const visibleEvidence =
    showAllEvidence || activeEvidenceId ? evidenceItems : evidenceItems.slice(0, 5);

  function focusSkill(skill: string) {
    const next = selectedSkill === skill ? null : skill;
    setSelectedSkill(next);
    if (next) {
      const target = evidenceItems.find(
        (item) => item.title.trim().toLowerCase() === next.trim().toLowerCase(),
      );
      if (target) {
        setShowAllEvidence(true);
        requestAnimationFrame(() => {
          document
            .getElementById(`evidence-${target.id}`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    }
  }

  return (
    <section className="panel space-y-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-5">
        <MatchRing score={matchScore} size={106} />
        <div className="min-w-0 flex-[1_1_220px]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="section-title">Job match</h3>
            <span className="chip text-[11.5px] font-medium text-ink-secondary">
              {scoreLabel(matchScore)}
            </span>
          </div>
          <p className="muted mt-1.5 max-w-[62ch] leading-relaxed">{analysis.summary}</p>
        </div>
      </div>

      <div className="space-y-4 border-y border-line-subtle py-5">
        {analysis.scoreBreakdown.map(({ id, label, score, maxScore, description }) => {
          const ratio = maxScore ? Math.max(0, Math.min(1, score / maxScore)) : 0;
          return (
            <div key={id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-[13.5px] font-medium">
                <span className="flex items-center gap-2 text-ink">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: breakdownTone[id] ?? 'var(--accent)' }}
                  />
                  {label}
                </span>
                <span className="tabular-nums text-ink">
                  {score}
                  <span className="font-normal text-ink-muted"> / {maxScore}</span>
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
                <m.div
                  className="h-full origin-left rounded-full"
                  style={{ backgroundColor: breakdownTone[id] ?? 'var(--accent)' }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: ratio }}
                  transition={{ duration: 0.62, ease: EASE_OUT }}
                />
              </div>
              <p className="text-[12px] leading-5 text-ink-muted">{description}</p>
            </div>
          );
        })}
      </div>

      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[13.5px] font-semibold text-ink">Matched skills</h4>
            {analysis.matchedSkills.length > 0 && evidenceItems.length > 0 && (
              <span className="text-[11.5px] text-ink-subtle">Select to highlight evidence</span>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {analysis.matchedSkills.map((skill) => {
              const isSelected = selectedSkill === skill;
              const hasQuote = evidenceItems.some(
                (item) => item.title.trim().toLowerCase() === skill.trim().toLowerCase(),
              );
              if (hasQuote) {
                return (
                  <button
                    key={skill}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => focusSkill(skill)}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent-soft-strong text-accent-text shadow-[0_0_0_1px_var(--accent)]'
                        : 'border-accent-border/80 bg-accent-soft text-accent-text hover:border-accent'
                    }`}
                  >
                    <Check size={12.5} className="shrink-0" />
                    <span className="truncate">{skill}</span>
                  </button>
                );
              }
              return (
                <span
                  key={skill}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent-border/70 bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent-text"
                >
                  <Check size={12.5} className="shrink-0" />
                  <span className="truncate">{skill}</span>
                </span>
              );
            })}
            {!analysis.matchedSkills.length && (
              <p className="muted text-[13px]">No matching skills found in the text.</p>
            )}
          </div>
        </div>

        {analysis.missingSkills.length > 0 && (
          <div>
            <h4 className="text-[13.5px] font-semibold text-ink">Skills to verify</h4>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {analysis.missingSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line-subtle bg-[var(--warn-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--warn-fg)]"
                >
                  <CircleHelp size={12.5} className="shrink-0" />
                  <span className="truncate">{skill}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {evidenceItems.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="text-[13.5px] font-semibold text-ink">
              Résumé evidence
              <span className="ml-2 text-[12px] font-normal tabular-nums text-ink-muted">
                {evidenceItems.length} {evidenceItems.length === 1 ? 'citation' : 'citations'}
              </span>
            </h4>
            {selectedSkill && (
              <button
                type="button"
                className="text-[12px] font-medium text-accent-text hover:underline"
                onClick={() => setSelectedSkill(null)}
              >
                Clear highlight
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {visibleEvidence.map((item) => {
              const highlighted = item.id === activeEvidenceId;
              return (
                <div
                  key={item.id}
                  id={`evidence-${item.id}`}
                  className={`rounded-xl border px-4 py-3 transition-colors duration-200 ${
                    highlighted
                      ? 'border-accent bg-accent-soft/65 shadow-[0_0_0_1px_var(--accent)]'
                      : 'border-line-subtle bg-surface-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-accent-text">{item.title}</p>
                    <span className="text-[11px] font-medium capitalize text-ink-subtle">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
          {evidenceItems.length > 5 && !activeEvidenceId && (
            <button
              type="button"
              onClick={() => setShowAllEvidence((v) => !v)}
              className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text hover:underline"
            >
              {showAllEvidence ? 'Show fewer citations' : `Show all ${evidenceItems.length} citations`}
              <ChevronDown
                size={14}
                className={`transition-transform duration-200 ${showAllEvidence ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
      )}

      <div className="panel-sunken p-4">
        <h4 className="text-[13.5px] font-semibold text-ink">{analysis.recommendation.title}</h4>
        <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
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
        <p className="mt-3 rounded-xl border border-line-subtle bg-[var(--warn-bg)] px-4 py-3 text-[13px] text-[var(--warn-fg)]">
          Read with English OCR. Verify the extracted text and contact details against the
          original scan.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-subtle p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-accent-border bg-accent-soft text-accent-text">
            <FileText size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-ink" title={resumeFileName}>
              {resumeFileName}
            </p>
            <p className="text-[12px] tabular-nums text-ink-muted">{formatSize(resumeFileSize)}</p>
          </div>
        </div>
        <a className="btn btn-sm" href={`${endpoint}/resume`} download>
          <Download size={14} />
          Download original
        </a>
      </div>
      <dl className="mt-5 divide-y divide-line-subtle text-[13.5px] leading-6">
        <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
          <dt className="font-semibold text-ink">Experience</dt>
          <dd className="text-ink-secondary">{candidate.experienceSummary}</dd>
        </div>
        <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
          <dt className="font-semibold text-ink">Education</dt>
          <dd className="text-ink-secondary">{candidate.education}</dd>
        </div>
        {candidate.certifications && candidate.certifications.length > 0 && (
          <div className="grid gap-1 py-3 sm:grid-cols-[150px_1fr]">
            <dt className="font-semibold text-ink">Certifications</dt>
            <dd className="text-ink-secondary">{candidate.certifications.join(' · ')}</dd>
          </div>
        )}
      </dl>
      {resumeText && (
        <details className="group mt-4 border-t border-line-subtle pt-4">
          <summary className="sr-summary inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-accent-text hover:underline">
            View extracted text
            <ChevronDown
              size={15}
              className="transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <div className="mt-3 max-h-[60vh] overflow-y-auto rounded-xl border border-line-subtle bg-surface-subtle p-4 text-[13.5px] leading-6 whitespace-pre-wrap text-ink-secondary">
            {resumeText}
          </div>
        </details>
      )}
    </section>
  );
}
