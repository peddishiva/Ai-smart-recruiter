// Usage: npx.cmd tsx tests/evaluation/retrieve.ts [--semantic <file>]
// Reports top-1 and top-3 retrieval, contact leaks, cold start and warm latency.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { contactOnly, retrievalCases } from './retrieval';

const { values } = parseArgs({
  options: { semantic: { type: 'string', default: 'src/server/semantic.ts' } },
});

async function main() {
  const file = path.resolve(values.semantic);
  readFileSync(file);
  const { relatedPassages } = (await import(pathToFileURL(file).href)) as typeof import('../../src/server/semantic');
  const time = async <T>(run: () => Promise<T>) => {
    const start = performance.now();
    return { value: await run(), ms: performance.now() - start };
  };
  // The first call loads the tokenizer, the ONNX runtime and the model.
  const cold = await time(() => relatedPassages('Prepared monthly reports for managers.', 'reporting'));
  let first = 0;
  let three = 0;
  for (const item of retrievalCases) {
    const found = (await relatedPassages(item.resume, item.query)).map((passage) => passage.quote);
    const rank = found.indexOf(item.relevant) + 1;
    if (rank === 1) first++;
    if (rank) three++;
    if (found.some((quote) => !item.resume.includes(quote))) throw new Error('Not verbatim: ' + item.id);
    console.log((rank ? 'rank ' + rank : 'missed') + '  ' + item.id + (rank === 1 ? '' : '  got: ' + found[0]));
  }
  const leaks = new Set<string>();
  for (const query of ['New York City', 'Dana Example', 'phone number', 'home address street', 'email']) {
    for (const passage of await relatedPassages(contactOnly.join('\n'), query)) leaks.add(passage.quote);
  }
  const warm: number[] = [];
  const document = retrievalCases.at(-1)!;
  for (let i = 0; i < 20; i++)
    warm.push((await time(() => relatedPassages(document.resume, document.query))).ms);
  warm.sort((a, b) => a - b);
  console.log('\nTop 1: ' + first + '/' + retrievalCases.length + '  Top 3: ' + three + '/' + retrievalCases.length);
  console.log('Contact lines returned: ' + leaks.size, [...leaks]);
  console.log('Cold start with first query: ' + cold.ms.toFixed(0) + ' ms');
  console.log(
    'Warm query over a 50-line résumé, n=20: median ' + warm[10].toFixed(0) + ' ms, p95 ' + warm[18].toFixed(0) + ' ms',
  );
}

void main();
