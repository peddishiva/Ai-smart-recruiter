// Usage: npx.cmd tsx tests/benchmark/ingest.ts [--sizes 10,50,100] [--mix txt|mixed] [--port 3311]
// Drives the real upload endpoint of a production build with two workers, like the browser.
// Starts its own loopback server and database in a temporary folder and removes both.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { cpus, tmpdir, totalmem } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';
import { docx, pdf } from '../evaluation/documents';
import { resumes } from './documents';

const { values } = parseArgs({
  options: {
    sizes: { type: 'string', default: '10,50,100' },
    mix: { type: 'string', default: 'mixed' },
    port: { type: 'string', default: '3311' },
  },
});
const port = Number(values.port);
const base = 'http://127.0.0.1:' + port;
const folder = mkdtempSync(path.join(tmpdir(), 'recruiter-benchmark-'));
const file = path.join(folder, 'benchmark.sqlite');
let server: ChildProcess;
let cookie = '';

async function start() {
  const free = await new Promise<boolean>((resolve) => {
    const probe = createServer().once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
  assert.ok(free, 'Port ' + port + ' is busy. Choose another with --port.');
  server = spawn(
    process.execPath,
    [require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '-p', String(port)],
    {
      stdio: 'ignore',
      windowsHide: true,
      env: { ...process.env, NODE_ENV: 'production', RECRUITER_DATABASE: file, RECRUITER_REGISTRATION: 'open', RECRUITER_ORIGIN: '' },
    },
  );
  for (let i = 0; i < 120; i++) {
    if (await fetch(base + '/login').then((res) => res.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The benchmark server did not start.');
}

// Ends only the process started above.
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  const ended = new Promise((resolve) => server.once('exit', resolve));
  server.kill('SIGKILL');
  await ended;
}

async function call(url: string, init: RequestInit = {}) {
  const response = await fetch(base + url, { ...init, headers: { cookie, ...init.headers } });
  return { status: response.status, body: await response.json(), response };
}
const json = (value: unknown): RequestInit => ({
  method: 'POST',
  body: JSON.stringify(value),
  headers: { 'Content-Type': 'application/json' },
});
const opening = {
  title: 'Benchmark role',
  description: 'Synthetic benchmark role.',
  requiredSkills: ['Java', 'SQL', 'Docker'],
  preferredSkills: ['Kubernetes'],
  experienceRequirement: '4 years',
  employmentType: 'full-time',
  status: 'open',
};
const createJob = async () => (await call('/api/jobs', json(opening))).body.id as string;
type Upload = { name: string; bytes: Buffer };
const upload = (job: string, { name, bytes }: Upload) =>
  call('/api/jobs/' + job + '/applications', {
    method: 'POST',
    body: new Uint8Array(bytes),
    headers: { 'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(name) },
  });

// Samples the working set of the server and every process below it, including parsers.
// Shared pages are counted once per process, so this is an upper estimate.
function sampleMemory() {
  let peak = 0;
  let most = 0;
  // Windows reuses process ids, so a child only counts if it started after its parent.
  const script =
    '$root=' + server.pid + ';while($true){$all=Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,WorkingSetSize,CreationDate;' +
    '$tree=@($all|?{$_.ProcessId -eq $root});for($i=0;$i -lt $tree.Count;$i++){$p=$tree[$i];' +
    '$tree+=@($all|?{$_.ParentProcessId -eq $p.ProcessId -and $_.CreationDate -ge $p.CreationDate})};' +
    '$sum=($tree|measure WorkingSetSize -Sum).Sum;"$sum $($tree.Count)";Start-Sleep -Milliseconds 300}';
  if (process.platform !== 'win32') return { finish: () => ({ peak: null, processes: null, last: null }) };
  let last = 0;
  const sampler = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
  sampler.stdout.on('data', (chunk: Buffer) => {
    for (const row of chunk.toString().trim().split(/\s*\n/)) {
      const [bytes, count] = row.split(' ').map(Number);
      if (!bytes) continue;
      peak = Math.max(peak, bytes);
      most = Math.max(most, count);
      last = count;
    }
  });
  return {
    finish: () => {
      sampler.kill();
      return { peak: peak ? Math.round(peak / 1024 / 1024) : null, processes: most || null, last };
    },
  };
}

async function batch(size: number, sources: string[]) {
  const files: Upload[] = await Promise.all(
    sources.slice(0, size).map(async (text, i) => {
      const kind = values.mix === 'txt' ? 'txt' : ['txt', 'pdf', 'docx'][i % 3];
      const bytes = kind === 'pdf' ? await pdf(text) : kind === 'docx' ? await docx(text) : Buffer.from(text);
      return { name: 'resume-' + i + '.' + kind, bytes };
    }),
  );
  const job = await createJob();
  const memory = sampleMemory();
  const latency: number[] = [];
  let errors = 0;
  let cursor = 0;
  const began = performance.now();
  async function worker() {
    while (cursor < files.length) {
      const item = files[cursor++];
      const start = performance.now();
      const { status } = await upload(job, item);
      latency.push(performance.now() - start);
      if (status !== 201) errors++;
    }
  }
  await Promise.all([worker(), worker()]);
  const seconds = (performance.now() - began) / 1000;
  await new Promise((resolve) => setTimeout(resolve, 1500)); // Let finished parsers exit.
  const { peak, processes, last } = memory.finish();
  latency.sort((a, b) => a - b);
  const at = (share: number) => Math.round(latency[Math.min(latency.length - 1, Math.floor(share * latency.length))]);
  const saved = (await call('/api/jobs/' + job + '/applications')).body as { applicationId: string; jobId: string }[];
  assert.equal(saved.length, size - errors, 'Lost or duplicated writes');
  assert.ok(saved.every((item) => item.jobId === job));
  return {
    job,
    files,
    row: {
      documents: size,
      errors,
      seconds: Number(seconds.toFixed(1)),
      'per minute': Math.round((size / seconds) * 60),
      'median ms': at(0.5),
      'p95 ms': at(0.95),
      'peak MB': peak,
      'peak processes': processes,
      'processes after': last,
    },
  };
}

async function main() {
  console.log(
    ['Node ' + process.version, cpus()[0].model.trim(), Math.round(totalmem() / 2 ** 30) + ' GB RAM', 'mix ' + values.mix].join(', '),
  );
  try {
    await start();
    const registered = await call(
      '/api/auth/register',
      json({ name: 'Benchmark', email: randomUUID() + '@example.test', password: randomUUID() }),
    );
    assert.equal(registered.status, 200);
    cookie = registered.response.headers.get('set-cookie')!.split(';')[0];

    const idle = sampleMemory();
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const { peak, last } = idle.finish();
    console.log('Idle server: ' + peak + ' MB in ' + last + ' processes');

    const sizes = values.sizes.split(',').map(Number);
    const sources = resumes(Math.max(...sizes));
    const rows = [];
    let latest: Awaited<ReturnType<typeof batch>> | undefined;
    for (const size of sizes) rows.push((latest = await batch(size, sources)).row);
    console.log('First row includes server warm-up. Memory covers the server and all of its child processes.');
    console.table(rows);

    const { job, files } = latest!;
    const [first] = files;
    const outcomes: Record<string, number> = {};
    outcomes['same bytes, new name'] = (await upload(job, { ...first, name: 'renamed.' + first.name.split('.')[1] })).status;
    const second = await createJob();
    outcomes['same bytes, second job'] = (await upload(second, first)).status;
    const third = await createJob();
    const together = await Promise.all(Array.from({ length: 4 }, (_, i) => upload(third, { ...first, name: i + '-' + first.name })));
    outcomes['four identical at once, stored'] = together.filter((item) => item.status === 201).length;
    outcomes['four identical at once, rejected as duplicate'] = together.filter((item) => item.status === 409).length;
    outcomes['broken PDF'] = (await upload(third, { name: 'broken.pdf', bytes: Buffer.from('%PDF-1.7 broken') })).status;
    outcomes['text renamed to DOCX'] = (await upload(third, { name: 'text.docx', bytes: Buffer.from('plain text') })).status;
    outcomes['unsupported type'] = (await upload(third, { name: 'image.png', bytes: Buffer.from('png') })).status;
    outcomes['valid file after failures'] = (await upload(third, files[1])).status;

    // Stop the server while uploads are in flight, then check what was kept.
    const interrupted = await createJob();
    const accepted: string[] = [];
    const pending = files.slice(0, 6).map((item) =>
      upload(interrupted, item).then(({ status, body }) => status === 201 && accepted.push(body.applicationId), () => false),
    );
    await Promise.race(pending);
    const before = (await call('/api/jobs/' + job + '/applications')).body;
    await stop();
    await Promise.all(pending);
    const db = new DatabaseSync(file);
    const count = (sql: string) => Number(Object.values(db.prepare(sql).get()!)[0]);
    assert.equal(Object.values(db.prepare('PRAGMA integrity_check').get()!)[0], 'ok');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    assert.equal(count('SELECT count(*) FROM applications a LEFT JOIN jobs j ON j.id=a.jobId WHERE j.id IS NULL'), 0);
    assert.equal(count('SELECT count(*) FROM (SELECT 1 FROM applications GROUP BY jobId,digest HAVING count(*)>1)'), 0);
    db.close();
    await start();
    assert.deepEqual((await call('/api/jobs/' + job + '/applications')).body, before);
    const kept = ((await call('/api/jobs/' + interrupted + '/applications')).body as { applicationId: string }[]).map(
      (item) => item.applicationId,
    );
    assert.ok(accepted.every((id) => kept.includes(id)), 'An acknowledged upload was lost');
    outcomes['uploads acknowledged before a forced stop'] = accepted.length;
    outcomes['of those, present after restart'] = accepted.filter((id) => kept.includes(id)).length;
    const retried = await Promise.all(files.slice(0, 6).map((item) => upload(interrupted, item)));
    outcomes['six files after retrying the batch'] = (await call('/api/jobs/' + interrupted + '/applications')).body.length;
    assert.ok(retried.every((item) => [201, 409].includes(item.status)));
    console.table(outcomes);
    console.log('Integrity, foreign keys, ownership, duplicates and restart checks passed.');
  } finally {
    await stop();
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
