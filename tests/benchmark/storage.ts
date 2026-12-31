// Usage: npx.cmd tsx tests/benchmark/storage.ts
// Times SQLite work without HTTP or document parsing, on a temporary database file.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase } from '../../src/server/database';
import { Workspace } from '../../src/server/recruiting';
import { resumes } from './documents';

const opening = {
  title: 'Benchmark role',
  description: 'Synthetic benchmark role.',
  requiredSkills: ['Java', 'SQL', 'Docker'],
  experienceRequirement: '4 years',
  employmentType: 'full-time',
  status: 'open',
};

async function main() {
  const folder = mkdtempSync(path.join(tmpdir(), 'recruiter-storage-'));
  const file = path.join(folder, 'storage.sqlite');
  const db = openDatabase(file);
  try {
    db.prepare('INSERT INTO users VALUES (?,?,?,?)').run('owner', 'owner', 'owner', 'unusable');
    const workspace = new Workspace('owner', db);
    const rows = [];
    for (const size of [100, 500, 1000]) {
      const job = workspace.saveJob(opening);
      const added: number[] = [];
      for (const text of resumes(size, size)) {
        const start = performance.now();
        await workspace.add(job.id, 'resume.txt', Buffer.from(text));
        added.push(performance.now() - start);
      }
      added.sort((a, b) => a - b);
      const time = (run: () => unknown) => {
        const start = performance.now();
        run();
        return Number((performance.now() - start).toFixed(1));
      };
      rows.push({
        'applications in job': size,
        'add, median ms': Number(added[size >> 1].toFixed(1)),
        'add, p95 ms': Number(added[Math.floor(size * 0.95)].toFixed(1)),
        'list job, ms': time(() => workspace.applications(job.id)),
        'job counts, ms': time(() => workspace.jobs()),
        // Blocks other requests for this long, because rescoring is one synchronous transaction.
        'rescore after edit, ms': time(() => workspace.saveJob({ ...opening, requiredSkills: ['Java', 'Rust'] }, job.id)),
      });
    }
    console.table(rows);
    // Vary the size of the separately stored file while editing metadata.
    const large = [];
    for (const kilobytes of [2, 200, 1000]) {
      const job = workspace.saveJob(opening);
      for (const text of resumes(50, kilobytes)) await workspace.add(job.id, 'resume.txt', Buffer.from(text));
      db.prepare('UPDATE application_files SET original=randomblob(?) WHERE applicationId IN (SELECT id FROM applications WHERE jobId=?)').run(kilobytes * 1024, job.id);
      const notes = workspace.applications(job.id).map(({ applicationId }) => {
        const start = performance.now();
        workspace.change(job.id, applicationId, { note: 'Benchmark note' });
        return performance.now() - start;
      });
      const start = performance.now();
      workspace.saveJob({ ...opening, requiredSkills: ['Java', 'Rust'] }, job.id);
      large.push({
        'original size, KB': kilobytes,
        'add one note, median ms': Number(notes.sort((a, b) => a - b)[25].toFixed(1)),
        'edit criteria with 50 applications, ms': Math.round(performance.now() - start),
      });
    }
    console.table(large);
  } finally {
    db.close();
    rmSync(folder, { recursive: true, force: true });
  }
}

void main();
