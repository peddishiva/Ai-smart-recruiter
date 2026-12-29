import type { Candidate, EvidenceItem, Job, ScoreBreakdown } from '@/types';
import { minimumYears, readExperience, readProfile } from './profile';
import { matchSkills } from './skills';

// One deterministic pass per application. The repository supplies identity,
// dates and any existing recruiter decision when persisting or re-scoring.
export function analyzeResume(text: string, job: Job): Candidate {
  const { profile, searchable } = readProfile(text);
  const { requiredMatches, preferredMatches, additional } = matchSkills(
    searchable,
    job.requiredSkills,
    job.preferredSkills,
  );
  const experience = readExperience(searchable);
  const target = minimumYears(job.experienceRequirement);
  const requiredHits = requiredMatches.filter((item) => item.quote);
  const preferredHits = preferredMatches.filter((item) => item.quote);
  const matched = [...requiredHits, ...preferredHits];
  const matchedSkills = matched.map((item) => item.label);
  const missingSkills = requiredMatches.filter((item) => !item.quote).map((item) => item.label);
  const requiredCount = requiredHits.length + ' of ' + requiredMatches.length;
  const preferredCount = preferredHits.length + ' of ' + preferredMatches.length;
  const experienceSummary = experience
    ? experience.years + (experience.years === 1 ? ' year' : ' years') + ' stated in résumé'
    : 'Experience duration not detected';

  // Return omitted weights to the required skills. Never invent requirements
  // from a job title or infer experience from age or graduation dates.
  const experienceWeight = target > 0 ? 20 : 0;
  const preferredWeight = preferredMatches.length ? 10 : 0;
  const requiredWeight = 100 - preferredWeight - experienceWeight;
  const scoreBreakdown: ScoreBreakdown[] = [
    {
      id: 'skills',
      label: 'Required skills',
      maxScore: requiredWeight,
      score: Math.round((requiredWeight * requiredHits.length) / Math.max(1, requiredMatches.length)),
      description: requiredCount + ' required skills mentioned. Each distinct skill counts once.',
    },
  ];
  if (preferredWeight) {
    scoreBreakdown.push({
      id: 'preferred',
      label: 'Preferred skills',
      maxScore: preferredWeight,
      score: Math.round((preferredWeight * preferredHits.length) / preferredMatches.length),
      description: preferredCount + ' preferred skills mentioned.',
    });
  }
  if (experienceWeight) {
    scoreBreakdown.push({
      id: 'experience',
      label: 'Stated experience',
      maxScore: experienceWeight,
      score: Math.round(experienceWeight * Math.min(1, (experience?.years ?? 0) / target)),
      description:
        experienceSummary +
        '. Target of ' +
        Number(target.toFixed(2)) +
        (target === 1 ? ' year.' : ' years.') +
        ' Check duration and relevance against the work history.',
    });
  }
  const matchScore = scoreBreakdown.reduce((sum, item) => sum + item.score, 0);
  const evidence: EvidenceItem[] = matched.flatMap(({ label, quote }, i) =>
    quote ? [{ id: 'skill-' + i, category: 'skills' as const, title: label, detail: quote }] : [],
  );
  if (experience) {
    evidence.push({
      id: 'duration',
      category: 'experience',
      title: experienceSummary,
      detail: experience.quote,
    });
  }

  const gaps: string[] = [];
  if (missingSkills.length) gaps.push('No explicit match for ' + missingSkills.join(', ') + '.');
  if (target && (!experience || experience.years < target)) {
    gaps.push('Confirm whether the work history meets the requested experience.');
  }
  const strengths: string[] = [];
  if (requiredHits.length)
    strengths.push(
      'Required skills mentioned include ' + requiredHits.map((item) => item.label).join(', ') + '.',
    );
  if (preferredHits.length)
    strengths.push('Also mentions ' + preferredHits.map((item) => item.label).join(', ') + '.');
  if (target && experience && experience.years >= target)
    strengths.push('Stated duration reaches the requested minimum.');

  const summary =
    requiredCount +
    ' required skills mentioned' +
    (preferredWeight ? ' and ' + preferredCount + ' preferred skills mentioned' : '') +
    '. ' +
    experienceSummary +
    '.';
  return {
    id: '',
    jobId: job.id,
    source: 'api-upload',
    addedAt: '',
    addedAtLabel: '',
    lastActivity: 'Résumé processed',
    ...profile,
    experienceYears: experience?.years ?? 0,
    experienceSummary,
    skills: [...matchedSkills, ...additional.map((item) => item.label)],
    resumeSummary: summary,
    status: 'new',
    matchScore,
    matchAnalysis: {
      summary,
      requiredSkillsMatched: requiredHits.length,
      requiredSkillsTotal: requiredMatches.length,
      matchedSkills,
      missingSkills,
      scoreBreakdown,
      evidence,
      strengths,
      gaps,
      weakerAreas: missingSkills,
      recommendation: {
        decision: 'recruiter-screen',
        title: gaps.length ? 'Verify missing evidence' : 'Review supporting experience',
        reason:
          'The score measures mentions of job criteria. A missing term can reflect wording or extraction gaps.',
        nextStep: gaps.length
          ? 'Check the original résumé for equivalent experience and ask about any gaps.'
          : 'Check how the applicant used these skills in recent work before deciding.',
      },
    },
  };
}
