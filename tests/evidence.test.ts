import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { roles, type RoleName } from './evaluation/roles';
import { evaluate, traceable, type Analyze } from './evaluation/metrics';
import { scenarios } from './evaluation/scenarios';

// EVIDENCE_ENGINE runs the same cases against another copy of src/server/engine.
const engine = path.resolve(process.env.EVIDENCE_ENGINE || 'src/server/engine', 'analyze.ts');
const load = async () => ((await import(pathToFileURL(engine).href)) as { analyzeResume: Analyze }).analyzeResume;
const person = 'Casey Example\ncasey@example.test\n';

function role(requiredSkills: string[], experienceRequirement = '') {
  return { ...roles.backend, requiredSkills, preferredSkills: [], experienceRequirement };
}

const mentions: [string, string, boolean][] = [
  // Everyday words and lookalikes
  ['React', 'Introduced React to a legacy code base.', true],
  ['React', 'Migrated the shop from React to Vue.', true],
  ['React', 'React quickly to outages.', false],
  ['React', 'Trained staff to react to alarms.', false],
  ['Excel', 'Used Excel at Deloitte for audits.', true],
  ['Excel', 'Reported in excel, word and outlook.', true],
  ['Excel', 'Teams that excel at service.', false],
  ['Excel', 'Excel at multitasking.', false],
  ['Express', 'Built Node and Express services.', true],
  ['Express', 'Moved the API from Koa to Express.', true],
  ['Express', 'Analyst at American Express.', false],
  ['Express', 'Coordinated express delivery routes.', false],
  ['Go', 'Built payment services in Go for a bank.', true],
  ['Go', 'Skills: python, go, rust', true],
  ['Go', 'Owned go-to-market plans and the go live date.', false],
  ['Go', 'Always willing to go above expectations.', false],
  ['C', 'Wrote drivers in C. Tested them on hardware.', true],
  ['C', 'Developed firmware in Embedded C. Designed boards.', true],
  ['C', 'Languages: C, C++ and Python', true],
  ['C', 'Languages: C++/C', true],
  ['C', 'Reported to C-suite leaders in Washington, D.C.', false],
  ['C', 'Kept vaccines at -20 °C with vitamin C kits.', false],
  ['R', 'Published 3 R packages.', true],
  ['R', 'Languages: Python, R', true],
  ['R', 'Led R&D and H.R. audits on SAP R/3.', false],
  ['Machine learning', 'Deployed 5 ML models.', true],
  ['Machine learning', 'Measured 50 ml samples.', false],
  ['Java', 'Wrote Java11 services.', true],
  ['Java', 'Wrote Java Script widgets.', false],
  ['JavaScript', 'Wrote Java Script widgets.', true],
  ['JavaScript', 'Animated charts with D3.js.', false],
  ['SQL', 'Stored events in NoSQL databases.', false],
  ['.NET', 'Maintained ASP.NET services.', true],
  ['.NET', 'Portfolio: casey.example.net', false],
  ['Node.js', 'Skills: Node JS', true],
  // Negation and its scope
  ['Docker', 'Released weekly without downtime using Docker.', true],
  ['Docker', 'No production experience using Docker.', false],
  ['Docker', 'Not currently using Docker.', false],
  ['Docker', 'Without exposure to Kubernetes, Docker or Helm.', false],
  ['AWS', 'Not certified by AWS.', false],
  ['SQL', 'SQL - no formal training, daily use since 2019.', true],
  ['SQL', 'Built no-code tools and SQL reports.', true],
  ['SQL', 'Libraries: scikit-learn, SQL', true],
  ['SQL', 'SQL: none', false],
  ['SQL', 'SQL (never used)', false],
  ['REST API', 'REST API - no experience.', false],
  ['Python', 'I don’t know Python.', false],
  ['Python', 'Python - currently learning.', false],
  ['Python', 'Keen to learn Python.', false],
  ['Python', 'Not only Java but also Python.', true],
  // Contact labels, wrapped lines and adverts
  ['CSS', 'Mobile-first CSS layouts.', true],
  ['Zendesk', 'Contact-center lead using Zendesk.', true],
  ['Java', 'Location: Java, Indonesia', false],
  ['Machine learning', 'Shipped models with machine\nlearning pipelines.', true],
  ['GraphQL', 'I have not worked with\nGraphQL in a job.', false],
  ['Python', 'We are looking for someone who knows Python.', false],
  ['Python', 'The ideal candidate must know SQL. I use Python daily.', true],
  ['Python', 'You will need at least 3 years of Python.', false],
  ['SQL', 'We are looking for improvements in SQL performance.', true],
  ['React', 'You will have seen my React work in the app store.', true],
  ['Java', 'Java: no, Python: yes', false],
];

test('skill mentions follow context for everyday words, negation, contact fields and adverts', async () => {
  const analyze = await load();
  const wrong = mentions.filter(
    ([skill, text, expected]) =>
      analyze(person + text, role([skill])).matchAnalysis.requiredSkillsMatched !== Number(expected),
  );
  assert.deepEqual(wrong, []);
});

const statements: [string, number][] = [
  ['5 years of experience as a developer.', 5],
  ['3+ years of experience.', 3],
  ['2.5 years of experience.', 2.5],
  ['30 months of experience.', 2.5],
  ['Over ten years in retail.', 10],
  ['1 year and 6 months of experience.', 1.5],
  ['1 yr 3 mos of experience.', 1.25],
  ['Total years of experience: 12+', 12],
  ['Experience: 5 years', 5],
  ['3 year hands-on experience.', 3],
  ['10 year track record in sales.', 10],
  ['6 years building APIs.\n2 years of experience with Docker.', 6],
  ['8 years as a support agent.\n6 months building homes.', 8],
  ['5 years of\nexperience in support.', 5],
  // Not a statement about the applicant's own tenure
  ['4 years as a student athlete.\n1 year of experience in sales.', 1],
  ['4 year B.Tech in Computer Science', 0],
  ['2 years diploma in nursing', 0],
  ['Signed a 5 year contract with a courier.', 0],
  ['Joined a firm with more than 30 years of experience in trading.', 0],
  ['Our team has 25 years of combined experience.', 0],
  ['A bakery with 40 years in business.', 0],
  ['Finished training 5 years ago in Pune.', 0],
  ['Cared for children from 3 to 5 years in a nursery.', 0],
  ['50 years old\nAge: 50 years', 0],
  ['B.Sc. 2015 - 2019\nDeveloper, 2019 - 2024', 0],
  ['Applicants must have at least 6 years of experience.', 0],
];

test('durations come only from statements about the applicant’s own work', async () => {
  const analyze = await load();
  const read = statements.map(([text]) => [text, analyze(person + text, role(['Rust'], '3 years')).experienceYears]);
  assert.deepEqual(read, statements);
});

test('evaluation set keeps its measured quality and every excerpt is traceable', async () => {
  const analyze = await load();
  const result = evaluate(scenarios.filter((item) => item.split === 'development'), analyze);
  assert.deepEqual(result.untraceable, []);
  assert.ok(result.total.fp <= 1, result.errors.join('\n'));
  assert.equal(result.total.fn, 0, result.errors.join('\n'));
  assert.ok(result.duration.correct >= 34, result.errors.join('\n'));
});

test('scores stay bounded, deterministic and equal to their components', async () => {
  const analyze = await load();
  for (const scenario of scenarios) {
    for (const overrides of [{}, { preferredSkills: [] }, { experienceRequirement: '' }]) {
      const job = { ...roles[scenario.role as RoleName], ...overrides };
      const result = analyze(scenario.text, job);
      const parts = result.matchAnalysis.scoreBreakdown;
      assert.deepEqual(analyze(scenario.text, job), result, scenario.id);
      assert.equal(parts.reduce((sum, part) => sum + part.maxScore, 0), 100, scenario.id);
      assert.equal(parts.reduce((sum, part) => sum + part.score, 0), result.matchScore, scenario.id);
      assert.ok(parts.every((part) => part.score >= 0 && part.score <= part.maxScore), scenario.id);
      assert.equal(result.status, 'new');
    }
  }
});

test('identity, repeated mentions and duplicate requirements do not change a score', async () => {
  const analyze = await load();
  const plain = ['Go Nakamura', 'Zoë O’Connor', 'Li Wei'];
  // A first line such as "Morgan Docker" is only recognisable as a person when contact
  // details follow it. Without them it reads like a skill list, a documented limit.
  const lookalikes = ['Ruby Java Singh', 'Morgan Docker'];
  for (const scenario of scenarios) {
    const job = roles[scenario.role];
    const [name] = scenario.text.split('\n');
    const expected = analyze(scenario.text, job).matchScore;
    const contactFollows = scenario.text.split('\n').slice(1, 5).some((line) => line.includes('@'));
    for (const other of contactFollows ? [...plain, ...lookalikes] : plain) {
      const renamed = scenario.text.replace(name, other).replace(/\S+@example\.test/, 'java.react@example.test');
      assert.equal(analyze(renamed, job).matchScore, expected, scenario.id + ' as ' + other);
    }
    const address = scenario.text.replace('\n', '\nLocation: Java, Indonesia\nAge: 58 years\nGender: Female\n');
    assert.equal(analyze(address, job).matchScore, expected, scenario.id + ' with personal fields');
    const doubled = { ...job, requiredSkills: [...job.requiredSkills, ...job.requiredSkills] };
    assert.equal(analyze(scenario.text, doubled).matchScore, expected, scenario.id + ' duplicated');
  }
  const once = analyze(person + 'Built Python tools.', role(['Python', 'Rust']));
  const often = analyze(person + 'Built Python tools.\nPython\nPython, Python and Python.', role(['Python', 'Rust']));
  assert.equal(often.matchScore, once.matchScore);
  assert.equal(often.matchAnalysis.evidence.length, once.matchAnalysis.evidence.length);
});

test('removing contact details from a line leaves verbatim excerpts', async () => {
  const analyze = await load();
  const text = person + 'Demo at https://example.test/x built with Python and Rust, reviewed by lee@example.test weekly.';
  const { evidence } = analyze(text, role(['Python', 'Rust'])).matchAnalysis;
  assert.equal(evidence.length, 2);
  for (const item of evidence) {
    assert.ok(traceable(text, item.detail), item.detail);
    assert.doesNotMatch(item.detail, /@|https?:/);
  }
});
