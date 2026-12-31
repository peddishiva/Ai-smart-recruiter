import type { Candidate, Job } from '../../src/types';
import { roles } from './roles';
import type { Scenario } from './scenarios';

export type Analyze = (text: string, job: Job) => Candidate;

export interface Tally {
  tp: number;
  fp: number;
  fn: number;
}

// An undefined denominator is reported as null, never as 0 or 1.
export function rates({ tp, fp, fn }: Tally) {
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = tp + fn ? tp / (tp + fn) : null;
  const f1 = tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null;
  return { precision, recall, f1 };
}

const comparable = (text: string) => text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

// Long excerpts are shortened with an ellipsis at either end. Nothing else may differ.
export function traceable(text: string, quote: string) {
  const inner = comparable(quote.replace(/^…|…$/g, ''));
  return inner.length > 0 && comparable(text).includes(inner);
}

export function evaluate(scenarios: Scenario[], analyze: Analyze) {
  const total: Tally = { tp: 0, fp: 0, fn: 0 };
  const required: Tally = { tp: 0, fp: 0, fn: 0 };
  const preferred: Tally = { tp: 0, fp: 0, fn: 0 };
  const bySkill = new Map<string, Tally>();
  const errors: string[] = [];
  const untraceable: string[] = [];
  const described = { total: 0, found: 0 };
  const ambiguous = { total: 0, found: 0 };
  const duration = { scored: 0, correct: 0, overstated: 0, understated: 0, review: 0 };

  for (const scenario of scenarios) {
    const job = roles[scenario.role];
    const result = analyze(scenario.text, job);
    const matched = new Set(result.matchAnalysis.matchedSkills);
    for (const skill of [...job.requiredSkills, ...job.preferredSkills]) {
      const found = matched.has(skill);
      if (scenario.ambiguous?.includes(skill)) {
        ambiguous.total++;
        if (found) ambiguous.found++;
        continue;
      }
      if (scenario.described?.includes(skill)) {
        described.total++;
        if (found) described.found++;
        continue;
      }
      const expected = skill in scenario.present;
      if (!expected && !found) continue;
      const outcome = expected && found ? 'tp' : expected ? 'fn' : 'fp';
      const skillTally = bySkill.get(skill) ?? { tp: 0, fp: 0, fn: 0 };
      skillTally[outcome]++;
      bySkill.set(skill, skillTally);
      total[outcome]++;
      (job.requiredSkills.includes(skill) ? required : preferred)[outcome]++;
      if (outcome !== 'tp') {
        const quote = result.matchAnalysis.evidence.find((item) => item.title === skill)?.detail;
        errors.push(outcome.toUpperCase() + ' ' + scenario.id + ' ' + skill + (quote ? ' <- ' + quote : ''));
      }
    }
    for (const item of result.matchAnalysis.evidence) {
      if (!traceable(scenario.text, item.detail)) untraceable.push(scenario.id + ' <- ' + item.detail);
    }
    if (scenario.years === 'review') {
      duration.review++;
    } else {
      duration.scored++;
      const expected = scenario.years ?? 0;
      const difference = result.experienceYears - expected;
      if (Math.abs(difference) < 0.01) duration.correct++;
      else {
        duration[difference > 0 ? 'overstated' : 'understated']++;
        errors.push('YEARS ' + scenario.id + ' expected ' + expected + ', read ' + result.experienceYears);
      }
    }
  }
  return {
    scenarios: scenarios.length,
    total,
    required,
    preferred,
    bySkill,
    described,
    ambiguous,
    duration,
    untraceable,
    errors,
  };
}
