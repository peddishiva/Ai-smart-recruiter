import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeResume } from '../src/server/engine/analyze';
import { roles } from './evaluation/roles';

// Independent synthetic challenge set. Each row defines two target skills and
// a plausible task. Labels below are specified independently of engine output.
const tracks = [
  ['Java', 'Docker', 'parcel routing services', 'JavaScript'],
  ['SQL', 'Tableau', 'hospital waiting time dashboards', 'NoSQL'],
  ['React', 'TypeScript', 'museum ticketing forms', 'React calmly to incidents'],
  ['Python', 'Excel', 'store demand forecasts', 'Pythonista'],
  ['Figma', 'CSS', 'mobile banking layouts', 'SCSS'],
  ['C++', 'Git', 'satellite telemetry readers', 'C#'],
  ['AWS', 'Terraform', 'disaster recovery infrastructure', 'drawstrings'],
  ['Selenium', 'Jenkins', 'marketplace regression checks', 'seleniumoxide'],
  ['Kubernetes', 'Linux', 'compute cluster upgrades', 'KubernetesLab'],
  ['C#', 'Azure', 'appointment scheduling systems', 'C++'],
] as const;

test('120 independent synthetic profiles: evidence and identity invariance', () => {
  const unique = new Set<string>();
  let tp = 0,
    fp = 0,
    fn = 0;
  for (const [a, b, project, trap] of tracks) {
    const job = { ...roles.frontend, requiredSkills: [a, b], preferredSkills: [] };
    const cases: [string, string[]][] = [
      ['Shipped ' + project + ' using ' + a + ' and ' + b + '.', [a, b]],
      ['Supported ' + project + ' in ' + a + '.', [a]],
      ['Maintained ' + project + ' with ' + b + '.', [b]],
      ['Documented ' + project + ' for field engineers.', []],
      ['Tools: ' + a.toUpperCase() + ' / ' + b.toLowerCase() + '\nPortfolio: ' + project, [a, b]],
      ['Experience with ' + project + '. No experience with ' + a + '.', []],
      ['Implemented ' + project + ' using ' + b + '. Never used ' + a + '.', [b]],
      ['Projects: ' + project + '\n' + trap + '.', []],
      ['Led ' + project + '\nSkills: ' + a + ', ' + a + '; ' + a, [a]],
      ['Delivered ' + project + ' using\n' + b + ' in production.', [b]],
      ['Skills\n• ' + a + '\n• ' + b + '\nRecent work: ' + project, [a, b]],
      ['Built ' + project + ' with ' + a + '.\nReferences available upon request.', [a]],
    ];
    let hits = 0,
      extra = 0,
      miss = 0;
    for (const [body, want] of cases) {
      unique.add(body);
      const run = (name: string) =>
        analyzeResume(
          name + '\n' + name.replace(' ', '.') + '@example.test\nWork experience\n' + body,
          job,
        );
      const first = run('Rowan West');
      const second = run('Asha Lake');
      assert.equal(first.matchScore, second.matchScore);
      const got = first.matchAnalysis.matchedSkills;
      assert.deepEqual(got, second.matchAnalysis.matchedSkills);
      for (const skill of [a, b]) {
        if (got.includes(skill)) {
          if (want.includes(skill)) hits++;
          else extra++;
        } else if (want.includes(skill)) miss++;
      }
    }
    console.log(a, b, { hits, extra, miss });
    tp += hits;
    fp += extra;
    fn += miss;
  }
  assert.equal(unique.size, 120);
  console.log({ tp, fp, fn, precision: tp / (tp + fp), recall: tp / (tp + fn) });
  assert.ok(tp / (tp + fp) >= 0.95 && tp / (tp + fn) >= 0.95);
});
