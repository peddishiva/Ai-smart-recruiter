import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { analyzeResume } from '../src/server/engine/analyze';
import { relatedPassages } from '../src/server/semantic';
import { roles } from './evaluation/roles';

// Kept in its own file because each test file runs in its own process. The model is looked
// up under the working directory, so an empty one stands in for a missing model and the
// installed files are never moved.
test('without model files search fails clearly, matching still works and a later setup is picked up', async () => {
  const home = process.cwd();
  const empty = mkdtempSync(path.join(tmpdir(), 'recruiter-no-model-'));
  const text = 'Built Python services with SQL for a bank.';
  process.chdir(empty);
  try {
    await assert.rejects(relatedPassages(text, 'banking'), /Local model unavailable/);
    assert.deepEqual(analyzeResume(text, roles.data).matchAnalysis.matchedSkills, ['Python', 'SQL']);
  } finally {
    process.chdir(home);
    rmdirSync(empty);
  }
  if (existsSync('.models/model_quantized.onnx'))
    assert.deepEqual((await relatedPassages(text, 'banking software')).map((item) => item.quote), [text]);
});
