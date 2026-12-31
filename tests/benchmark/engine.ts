// Usage: npx.cmd tsx tests/benchmark/engine.ts [--engine <dir>]
// Times the pure analysis step, without parsing, storage or HTTP. Analysis runs inside the
// database write transaction, so the slowest document sets how long other writes can wait.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { roles } from '../evaluation/roles';
import type { Analyze } from '../evaluation/metrics';
import { resumes } from './documents';

const { values } = parseArgs({ options: { engine: { type: 'string', default: 'src/server/engine' } } });
const limit = 150_000;
const fill = (unit: string) => unit.repeat(Math.ceil(limit / unit.length)).slice(0, limit);

async function main() {
  const file = path.resolve(values.engine, 'analyze.ts');
  const { analyzeResume } = (await import(pathToFileURL(file).href)) as { analyzeResume: Analyze };
  const time = (text: string) => {
    const start = performance.now();
    analyzeResume(text, roles.backend);
    return performance.now() - start;
  };
  const documents = resumes(100);
  for (const text of documents) time(text); // Warm the compiler before measuring.
  const samples = Array.from({ length: 5 }, () => documents.map(time))
    .flat()
    .sort((a, b) => a - b);
  console.log('Engine: ' + values.engine);
  console.log(
    'Ordinary résumé, n=500: median ' + samples[250].toFixed(2) + ' ms, p95 ' + samples[475].toFixed(2) + ' ms',
  );
  const worst: Record<string, string> = {
    'one line of prose': fill('Built Python services with SQL for a bank and led a team of five people '),
    'repeated homonym': fill('go react c excel '),
    'repeated negation': fill('no experience with java '),
    'repeated durations': fill('5 years in sales and 3 months as a clerk '),
    'wrapped lower-case lines': fill('worked with java and\n'),
    'dots and domains': fill('a.b.c.d.e.f.g.h.i.j '),
    'one unbroken word': fill('a'),
    'digits only': fill('1234567890 '),
  };
  for (const [name, text] of Object.entries(worst))
    console.log('150,000 characters, ' + name + ': ' + Math.min(time(text), time(text)).toFixed(0) + ' ms');
}

void main();
