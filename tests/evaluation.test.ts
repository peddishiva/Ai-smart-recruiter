import assert from 'node:assert/strict';
import test from 'node:test';
import { roles } from './evaluation/roles';
import { rates } from './evaluation/metrics';
import { scenarios } from './evaluation/scenarios';

test('evaluation labels are complete, supported by the text and split before tuning', () => {
  assert.ok(scenarios.length >= 30);
  assert.equal(new Set(scenarios.map((item) => item.id)).size, scenarios.length);
  assert.equal(new Set(scenarios.map((item) => item.role)).size, Object.keys(roles).length);
  assert.ok(scenarios.filter((item) => item.split === 'holdout').length >= 10);
  for (const item of scenarios) {
    const job = roles[item.role];
    const criteria = new Set([...job.requiredSkills, ...job.preferredSkills]);
    const labelled = [...Object.keys(item.present), ...(item.described ?? []), ...(item.ambiguous ?? [])];
    assert.equal(new Set(labelled).size, labelled.length, item.id);
    for (const skill of labelled) assert.ok(criteria.has(skill), item.id + ' ' + skill);
    for (const phrase of Object.values(item.present)) assert.ok(item.text.includes(phrase), item.id + ' ' + phrase);
  }
});

test('metrics report undefined denominators instead of a flattering value', () => {
  assert.deepEqual(rates({ tp: 0, fp: 0, fn: 0 }), { precision: null, recall: null, f1: null });
  assert.deepEqual(rates({ tp: 0, fp: 0, fn: 2 }), { precision: null, recall: 0, f1: 0 });
  assert.deepEqual(rates({ tp: 3, fp: 1, fn: 1 }), { precision: 0.75, recall: 0.75, f1: 0.75 });
});
