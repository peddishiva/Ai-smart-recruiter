// Usage: npx.cmd tsx tests/evaluation/run.ts [--split development|holdout] [--engine <dir>] [--errors] [--json]
// --engine points at another copy of src/server/engine, so two versions can be compared on the same labels.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { evaluate, rates, type Analyze, type Tally } from './metrics';
import { scenarios } from './scenarios';

const { values } = parseArgs({
  options: {
    split: { type: 'string' },
    engine: { type: 'string', default: 'src/server/engine' },
    errors: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
  },
});
const percent = (value: number | null) => (value === null ? 'n/a' : (value * 100).toFixed(1) + '%');
const row = (tally: Tally) => {
  const { precision, recall, f1 } = rates(tally);
  return { ...tally, precision: percent(precision), recall: percent(recall), F1: percent(f1) };
};

async function main() {
  const file = path.resolve(values.engine, 'analyze.ts');
  const { analyzeResume } = (await import(pathToFileURL(file).href)) as { analyzeResume: Analyze };
  const splits = values.split ? [values.split] : ['development', 'holdout'];
  const report = splits.map((split) => {
    const cases = scenarios.filter((item) => item.split === split);
    if (!cases.length) throw new Error('Unknown split ' + split);
    return { split, ...evaluate(cases, analyzeResume) };
  });
  if (values.json) {
    console.log(
      JSON.stringify(
        report.map((item) => ({ ...item, bySkill: Object.fromEntries(item.bySkill) })),
        null,
        2,
      ),
    );
    return;
  }
  console.log('Engine: ' + values.engine + '. Synthetic labels. Not a measure of hiring accuracy.');
  for (const item of report) {
    console.log('\n' + item.split + ': ' + item.scenarios + ' scenarios');
    console.table({ all: row(item.total), required: row(item.required), preferred: row(item.preferred) });
    console.table(Object.fromEntries([...item.bySkill].sort().map(([skill, tally]) => [skill, row(tally)])));
    console.log('Duration', item.duration);
    console.log('Described but not named (excluded)', item.described, 'Ambiguous (excluded)', item.ambiguous);
    console.log('Evidence not traceable to the source text:', item.untraceable.length);
    if (values.errors) for (const line of [...item.errors, ...item.untraceable]) console.log('  ' + line);
  }
}

void main();
