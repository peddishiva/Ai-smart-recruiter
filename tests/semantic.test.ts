import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { semanticEvidence } from '../src/server/semantic';

const localModel = {
  skip: existsSync('.models/model_quantized.onnx')
    ? false
    : 'Run npm run setup:ai for the offline MiniLM test.',
};
const contact = [
  'Dana Example',
  'Email: dana@example.invalid',
  'Phone: +1 (212) 555-0123',
  'https://example.invalid/software/profile',
  'Address: 25 Sample Street',
  '123 Sunset Boulevard, Mountain View, California 94043',
  'Location: New York City',
].join('\n');

test('empty queries and contact-only profiles do not need the model', async () => {
  assert.deepEqual(await semanticEvidence(contact, 'New York City'), []);
  assert.deepEqual(await semanticEvidence('Software engineering', '  '), []);
  assert.deepEqual(await semanticEvidence('', 'Recruiter'), []);
});

test(
  'offline embeddings retrieve different verbatim passages for paraphrased queries',
  localModel,
  async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', () => {
      throw new Error('Network access is disabled');
    });
    const fraud = 'Trained a neural network to detect fraudulent card transactions.';
    const database = 'Optimized SQL queries and tuned indexes for PostgreSQL.';
    const resume = [
      contact,
      database,
      fraud,
      fraud,
      'Reduced warehouse shipping delays by reorganizing delivery schedules.',
      'Created new employee orientation courses for incoming hires.',
      'Served breakfast in a downtown restaurant.',
    ].join('\n');

    const [first, second] = await Promise.all([
      semanticEvidence(resume, 'machine learning for payment fraud prevention'),
      semanticEvidence(resume, 'relational database performance optimization'),
    ]);
    assert.equal(first[0], fraud);
    assert.equal(second[0], database);
    for (const result of [first, second]) {
      assert.ok(result.length <= 3);
      assert.equal(new Set(result).size, result.length);
      assert.ok(result.every((quote) => resume.includes(quote) && !contact.includes(quote)));
    }
    assert.equal(fetch.mock.callCount(), 0);
  },
);

test(
  'long profiles remain bounded and return no more than three relevant snippets',
  localModel,
  async () => {
    const short = 'Trained deep learning models';
    assert.deepEqual(await semanticEvidence(short, 'Training neural networks'), [short]);
    const text = Array.from(
      { length: 100 },
      (_, index) => 'Improved SQL database query performance on project ' + index + '.',
    ).join('\n');
    const results = await semanticEvidence(text, 'Optimizing relational database queries');
    assert.equal(results.length, 3);
    assert.ok(results.every((quote) => text.includes(quote) && quote.length <= 400));
  },
);
