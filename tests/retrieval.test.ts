import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { relatedPassages } from '../src/server/semantic';
import { contactOnly, retrievalCases } from './evaluation/retrieval';

const localModel = {
  skip: existsSync('.models/model_quantized.onnx') ? false : 'Run npm run setup:ai for the offline MiniLM test.',
};

test('contact details in common layouts never become searchable passages', async () => {
  // Each line is searched with itself, the strongest possible match. An empty result
  // means the line was excluded before the model was needed.
  const returned = [];
  for (const line of contactOnly) returned.push(...(await relatedPassages(line, line)));
  assert.deepEqual(returned, []);
});

test('labelled passages are retrieved verbatim, including lines that resemble contact fields', localModel, async () => {
  const ranks = [];
  for (const item of retrievalCases) {
    const quotes = (await relatedPassages(item.resume, item.query)).map((passage) => passage.quote);
    for (const quote of quotes) assert.ok(item.resume.includes(quote), quote);
    ranks.push([item.id, quotes.indexOf(item.relevant) + 1] as const);
  }
  const missed = ranks.filter(([, rank]) => rank === 0);
  assert.deepEqual(missed, []);
  assert.ok(ranks.filter(([, rank]) => rank === 1).length >= 12, JSON.stringify(ranks));
});
