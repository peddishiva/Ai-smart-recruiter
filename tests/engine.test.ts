import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { ZipFile } from 'yazl';
import { analyzeResume, extractResume, ResumeExtractionError } from '../src/server/engine';
import type { Job } from '../src/types';

function role(overrides: Partial<Job> = {}): Job {
  return {
    id: 'role',
    title: 'Software Developer',
    department: 'Engineering',
    location: 'Remote',
    employmentType: 'full-time',
    status: 'open',
    description: 'Develop web applications.',
    requiredSkills: ['React', 'TypeScript'],
    preferredSkills: ['AWS'],
    experienceRequirement: '4+ years',
    otherCriteria: [],
    educationRequirement: '',
    certifications: [],
    responsibilities: [],
    createdAt: '',
    updatedAt: '',
    candidateCount: 0,
    interviewCount: 0,
    shortlistedCount: 0,
    ...overrides,
  };
}

const profile = [
  'Casey Example',
  'Software Developer',
  'casey@example.org | +1 (415) 555-0102',
  'Location: Remote',
  '4 years of experience building React.js applications in TypeScript.',
  'Used Amazon Web Services for production workloads.',
  'B.Sc. in Computer Science',
].join('\n');

test('reads contact fields, ranks by job evidence, and leaves hiring decisions to people', () => {
  const match = analyzeResume(profile, role());
  assert.equal(match.name, 'Casey Example');
  assert.equal(match.email, 'casey@example.org');
  assert.equal(match.phone, '+1 (415) 555-0102');
  assert.equal(match.role, 'Software Developer');
  assert.equal(match.location, 'Remote');
  assert.equal(match.experienceYears, 4);
  assert.equal(match.education, 'B.Sc. in Computer Science');
  assert.equal(match.status, 'new');
  assert.equal(match.matchScore, 100);
  assert.deepEqual(match.matchAnalysis.matchedSkills, ['React', 'TypeScript', 'AWS']);
  assert.deepEqual(
    match.matchAnalysis.scoreBreakdown.map((p) => p.score),
    [70, 10, 20],
  );
  for (const quote of match.matchAnalysis.evidence) assert.ok(profile.includes(quote.detail));
  assert.deepEqual(analyzeResume(profile, role()), match);
  const other = analyzeResume(profile, role({ id: 'other', requiredSkills: ['Python', 'Excel'] }));
  assert.equal(other.matchScore, 30);
  assert.deepEqual(other.matchAnalysis.missingSkills, ['Python', 'Excel']);
  assert.equal(other.status, 'new');
  assert.notEqual(other.matchAnalysis.recommendation.decision, 'reject');
});

test('awards partial credit for explicit experience and handles omitted criteria', () => {
  const text = 'Sam Example\n24 months of experience with React and Django.';
  const result = analyzeResume(text, role({ experienceRequirement: '4–6 years' }));
  assert.equal(result.experienceYears, 2);
  assert.equal(result.matchScore, 45);
  assert.deepEqual(
    result.matchAnalysis.scoreBreakdown.map((p) => p.score),
    [35, 0, 10],
  );
  assert.ok(result.skills.includes('Django'));
  const skillsOnly = analyzeResume(text, role({ experienceRequirement: 'Open', preferredSkills: [] }));
  assert.equal(skillsOnly.matchScore, 50);
  assert.equal(skillsOnly.matchAnalysis.scoreBreakdown.length, 1);
  assert.equal(skillsOnly.matchAnalysis.scoreBreakdown[0].maxScore, 100);
});

test('recognizes punctuation and aliases once, and avoids false substring matches', () => {
  const text =
    'Pat Example\nSkills: C++, C#, .NET, JavaScript, NoSQL, PostgreSQL, K8s, NodeJS, CI-CD.\nNo experience with Rust.';
  const result = analyzeResume(
    text,
    role({
      requiredSkills: [
        'C',
        'C++',
        'C#',
        'dotnet',
        'Java',
        'SQL',
        'Postgres',
        'Kubernetes',
        'Node.js',
        'Rust',
        'CI/CD',
      ],
      preferredSkills: ['PostgreSQL', 'C++'],
      experienceRequirement: '',
    }),
  );
  assert.deepEqual(result.matchAnalysis.missingSkills, ['C', 'Java', 'SQL', 'Rust']);
  assert.deepEqual(result.matchAnalysis.matchedSkills, [
    'C++',
    'C#',
    'dotnet',
    'Postgres',
    'Kubernetes',
    'Node.js',
    'CI/CD',
  ]);
  assert.equal(result.matchScore, 64);
  const js = analyzeResume(
    'Avery Example\nSkills: Next.js and React.js.',
    role({ requiredSkills: ['JavaScript'] }),
  );
  assert.equal(js.matchScore, 0);
});

test('omits personal information, links and age from scoring', () => {
  const text =
    'Ruby Example\nreact@example.org\nhttps://example.org/aws\nLocation: Java\n50 years old\nGender: Female\nExperienced in PHP.';
  const result = analyzeResume(text, role({ requiredSkills: ['Ruby', 'React', 'Java'] }));
  assert.equal(result.matchScore, 0);
  assert.equal(result.experienceYears, 0);
  assert.equal(result.matchAnalysis.evidence.length, 0);
  assert.equal(result.status, 'new');
});

test('keeps unlabelled skill lists searchable without inventing a name', () => {
  const result = analyzeResume('React TypeScript Node.js\n5 years experience\nAWS', role());
  assert.equal(result.name, 'Name not detected');
  assert.equal(result.matchScore, 100);
});

test('handles flattened fields and distinguishes machine learning from intended study', () => {
  const text =
    'Name: Casey Example Email: casey@example.org Location: Remote Skills: Machine learning with Python and SQL. Currently learning Java.';
  const result = analyzeResume(
    text,
    role({
      requiredSkills: ['ML', 'Python', 'SQL', 'Java'],
      preferredSkills: [],
      experienceRequirement: '',
    }),
  );
  assert.equal(result.name, 'Casey Example');
  assert.equal(result.location, 'Remote');
  assert.equal(result.email, 'casey@example.org');
  assert.equal(result.matchScore, 75);
  assert.deepEqual(result.matchAnalysis.missingSkills, ['Java']);
});

test('reads UTF-8 and BOM-tagged UTF-16, rejecting unreadable or mismatched files', async () => {
  assert.equal(await extractResume(Buffer.from(profile.replaceAll('\n', '\r\n')), 'txt'), profile);
  assert.equal(await extractResume(Buffer.from('\ufeff' + profile, 'utf16le'), 'txt'), profile);
  await assert.rejects(extractResume(Buffer.from(profile), 'pdf'), /extension/);
  await assert.rejects(extractResume(Buffer.from([0xff, 0xaa]), 'txt'), /UTF-8/);
  await assert.rejects(extractResume(Buffer.from('x'.repeat(150001)), 'txt'), /150,000/);
  await assert.rejects(extractResume(Buffer.from(' '), 'txt'), /readable text/);
  await assert.rejects(extractResume(Buffer.alloc(10 * 1024 * 1024 + 1), 'txt'), /10 MB/);
  await assert.rejects(
    extractResume(Buffer.from('d0cf11e0a1b11ae1', 'hex'), 'doc'),
    ResumeExtractionError,
  );
});

test('reads English text from an image-only PDF locally', async () => {
  const { createCanvas } = await import('@napi-rs/canvas');
  const canvas = createCanvas(1200, 900);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 1200, 900);
  ctx.fillStyle = 'black';
  ctx.font = '48px Arial';
  ctx.fillText('Morgan Jones', 60, 100);
  ctx.fillText('Software Engineer', 60, 200);
  ctx.fillText('Built Python services for banking.', 60, 300);
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(canvas.toBuffer('image/png'));
  doc.addPage([600, 450]).drawImage(img, { x: 0, y: 0, width: 600, height: 450 });
  let used = false;
  assert.match(
    await extractResume(Buffer.from(await doc.save()), 'pdf', () => {
      used = true;
    }),
    /Python/,
  );
  assert.ok(used);
});

test('extracts and matches actual PDF text, rejecting blank PDFs', async () => {
  const blank = await PDFDocument.create();
  blank.addPage().drawRectangle({ x: 20, y: 20, width: 10, height: 10 });
  await assert.rejects(extractResume(Buffer.from(await blank.save()), 'pdf'), /OCR/);
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  profile.split('\n').forEach((line, i) => page.drawText(line, { x: 30, y: 700 - i * 20, size: 11 }));
  const text = await extractResume(Buffer.from(await pdf.save()), 'pdf');
  assert.equal(text, profile);
  assert.equal(analyzeResume(text, role()).matchScore, 100);
});

async function wordPackage(document: string) {
  const archive = new ZipFile();
  archive.addBuffer(Buffer.from(document), 'word/document.xml');
  archive.addBuffer(
    Buffer.from('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>'),
    '[Content_Types].xml',
  );
  archive.end();
  const chunks: Buffer[] = [];
  for await (const chunk of archive.outputStream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

test('reads DOCX runs, entities and paragraphs, excluding deleted and hidden text', async () => {
  const file = await wordPackage(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      '<w:p><w:r><w:t>Casey Example</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t>4 years of experience using React &amp; Type</w:t></w:r><w:r><w:t>Script</w:t></w:r></w:p>' +
      '<w:p><w:del><w:r><w:t>AWS</w:t></w:r></w:del><w:r><w:rPr><w:vanish/></w:rPr><w:t>AWS</w:t></w:r></w:p>' +
      '</w:body></w:document>',
  );
  const text = await extractResume(file, 'docx');
  assert.equal(text, 'Casey Example\n4 years of experience using React & TypeScript');
  assert.equal(analyzeResume(text, role()).matchScore, 90);
});

test('rejects overlarge expanded DOCX parts and unsupported XML declarations', async () => {
  await assert.rejects(
    extractResume(await wordPackage('x'.repeat(4 * 1024 * 1024 + 1)), 'docx'),
    /too complex/,
  );
  await assert.rejects(
    extractResume(await wordPackage('<!DOCTYPE document><document/>'), 'docx'),
    /declaration/,
  );
});
