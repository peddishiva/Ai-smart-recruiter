import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeResume, extractResume, ResumeExtractionError } from '../src/server/engine';
import { docx, pdf, wordDocument } from './evaluation/documents';
import { roles } from './evaluation/roles';
import { scenarios } from './evaluation/scenarios';

const comparable = (text: string, role: keyof typeof roles) => {
  const { matchScore, experienceYears, matchAnalysis, name, email } = analyzeResume(text, roles[role]);
  return { matchScore, experienceYears, name, email, matched: matchAnalysis.matchedSkills };
};

test('the same résumé gives the same evidence as text, PDF and DOCX', async () => {
  // One clear case per role keeps this to a dozen short-lived parser processes.
  const cases = scenarios.filter((item) => item.split === 'development' && item.id.endsWith('-clear'));
  assert.equal(cases.length, 6);
  for (const { id, text, role } of cases) {
    const expected = comparable(await extractResume(Buffer.from(text), 'txt'), role);
    const [fromPdf, fromDocx] = await Promise.all([
      extractResume(await pdf(text), 'pdf'),
      extractResume(await docx(text), 'docx'),
    ]);
    assert.deepEqual(comparable(fromPdf, role), expected, id + ' PDF');
    assert.deepEqual(comparable(fromDocx, role), expected, id + ' DOCX');
  }
});

test('DOCX visibility settings only hide the runs they apply to', async () => {
  const text = await extractResume(
    await wordDocument(
      // Word marks an explicit "not hidden" override with a false value.
      '<w:p><w:r><w:rPr><w:vanish w:val="0"/></w:rPr><w:t>Python developer</w:t></w:r></w:p>' +
        // A hidden paragraph mark says nothing about the text in the paragraph.
        '<w:p><w:pPr><w:rPr><w:vanish/></w:rPr></w:pPr><w:r><w:t>Maintained SQL reports</w:t></w:r></w:p>' +
        '<w:p><w:r><w:rPr><w:vanish/></w:rPr><w:t>Secret keyword list</w:t></w:r><w:r><w:t>Visible end</w:t></w:r></w:p>' +
        '<w:p><w:r><w:t>Contact</w:t><w:noBreakHyphen/><w:t>centre lead</w:t></w:r></w:p>',
    ),
    'docx',
  );
  assert.equal(text, 'Python developer\nMaintained SQL reports\nVisible end\nContact-centre lead');
});

test('invalid files are rejected with a controlled message and the next file still works', async () => {
  const valid = await docx('Casey Example\nBuilt Python services.');
  const rejected: [Buffer, 'pdf' | 'docx' | 'doc' | 'txt'][] = [
    [Buffer.alloc(0), 'txt'],
    [Buffer.from('%PDF-1.7 truncated'), 'pdf'],
    [valid.subarray(0, valid.length / 2), 'docx'],
    [valid, 'pdf'],
    [valid, 'txt'],
    [Buffer.alloc(10 * 1024 * 1024 + 1, 'a'), 'pdf'],
    [Buffer.from('12345 67890 12345 67890 12345'), 'txt'],
  ];
  const results = await Promise.allSettled(rejected.map(([bytes, type]) => extractResume(bytes, type)));
  for (const [i, result] of results.entries()) {
    assert.equal(result.status, 'rejected', 'case ' + i);
    const { reason } = result as PromiseRejectedResult;
    assert.ok(reason instanceof ResumeExtractionError, 'case ' + i + ' ' + reason);
    assert.doesNotMatch(reason.message, /[A-Z]:\\|node_modules|\bat \w/);
  }
  assert.match(await extractResume(valid, 'docx'), /Python/);
});

test('character and page limits apply at the documented cutoffs', async () => {
  const line = 'Built Python services for a bank. ';
  const exact = line.repeat(5000).slice(0, 149_999) + '.';
  assert.equal((await extractResume(Buffer.from(exact), 'txt')).length, 150_000);
  await assert.rejects(extractResume(Buffer.from(exact + '.'), 'txt'), /150,000/);
  assert.match(await extractResume(await pdf(line, 50), 'pdf'), /Python/);
  await assert.rejects(extractResume(await pdf(line, 51), 'pdf'), /50 pages/);
});

test('a full parser queue rejects the overflow, drains and accepts files again', async () => {
  const file = await docx('Casey Example\nBuilt Python services.');
  // Two parsers run and 24 files wait. The other four are told to retry.
  const results = await Promise.allSettled(Array.from({ length: 30 }, () => extractResume(file, 'docx')));
  const refused = results.filter((item) => item.status === 'rejected');
  assert.equal(refused.length, 4);
  for (const { reason } of refused) assert.match(reason.message, /Retry in a moment/);
  assert.match(await extractResume(file, 'docx'), /Python/);
});
