import assert from 'node:assert/strict';
import test from 'node:test';
import type { ApplicationRecord } from '../src/types';
import { analyzeResume } from '../src/server/engine/analyze';
import { applicationCsv } from '../src/workspace/insights/downloads';
import { roles } from './evaluation/roles';

// Reads quoted CSV the way a spreadsheet does, so the test covers the round trip.
function parse(csv: string) {
  const rows: string[][] = [[]];
  let value = '';
  let quoted = false;
  for (let i = csv.startsWith('\ufeff') ? 1 : 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted && char === '"' && csv[i + 1] === '"') value += csv[++i];
    else if (char === '"') quoted = !quoted;
    else if (!quoted && (char === ',' || char === '\n')) {
      rows.at(-1)!.push(value);
      value = '';
      if (char === '\n') rows.push([]);
    } else if (quoted || char !== '\r') value += char;
  }
  return rows.filter((row) => row.length);
}

test('exported cells keep delimiters and line breaks, and never start a formula', () => {
  const names = ['Lane, "Avery"', 'Line\r\nbreak', '=1+1', '+44 20', '-2', '@cmd', '\t=1', ' ＝1', "O'Neil", '日本 語'];
  const candidate = analyzeResume('Avery Lane\nBuilt SQL reports.', roles.backend);
  const at = '2026-01-05T10:00:00.000Z';
  const records = names.map((name, i): ApplicationRecord => ({
    applicationId: String(i),
    jobId: 'job',
    resumeFileName: 'a.txt',
    resumeFileSize: 1,
    resumeFileType: 'txt',
    createdAt: at,
    updatedAt: at,
    notes: [],
    history: [],
    candidate: { ...candidate, name },
  }));
  const [heading, ...rows] = parse(applicationCsv(records, [{ ...roles.backend, id: 'job', title: 'A, "B"\nC' }]));
  assert.equal(rows.length, names.length);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.length, heading.length);
    assert.equal(row[0], 'A, "B"\nC');
    const cell = row[heading.indexOf('Name')];
    assert.equal(cell.replace(/^'(?=[\s=+\-@＝])/, ''), names[i]);
    assert.doesNotMatch(cell, /^[\s\ufeff]*[=+\-@＝＋－＠]/);
  }
});
