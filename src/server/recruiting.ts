import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { ApplicationRecord, Job, UploadFileType } from '@/types';
import { database, transaction, scoreVersion } from './database';
import { Problem } from './http';
import { analyzeResume, extractResume, ResumeExtractionError } from './engine';

const short = z.string().trim().max(200).default('');
const list = z
  .array(z.string().trim().min(1).max(500))
  .max(60)
  .transform((values) => [...new Map(values.map((item) => [item.toLowerCase(), item])).values()]);
const jobInput = z
  .object({
    title: z.string().trim().min(1, 'Enter a job title.').max(120),
    department: short,
    location: short,
    employmentType: z.enum(['full-time', 'part-time', 'contract', 'internship']),
    description: z.string().trim().min(1, 'Describe the job.').max(16000),
    responsibilities: list.default([]),
    requiredSkills: list.refine((items) => items.length > 0, 'Add at least one required skill.'),
    preferredSkills: list.default([]),
    experienceRequirement: short,
    educationRequirement: short,
    certifications: list.default([]),
    otherCriteria: list.default([]),
    status: z.enum(['draft', 'open', 'paused', 'closed']),
  })
  .transform((job) => {
    const required = new Set(job.requiredSkills.map((item) => item.toLowerCase()));
    return {
      ...job,
      preferredSkills: job.preferredSkills.filter((item) => !required.has(item.toLowerCase())),
    };
  });

const actionInput = z.union([
  z.strictObject({
    contact: z.strictObject({
      name: z.string().trim().min(1).max(100),
      email: z.union([z.string().trim().max(254).email(), z.literal('')]),
      phone: z.string().trim().max(50),
      role: z.string().trim().max(160),
      location: z.string().trim().max(160),
    }),
  }),
  z.strictObject({
    status: z.enum(['new', 'reviewing', 'shortlisted', 'interview', 'rejected', 'hired']),
  }),
  z.strictObject({ note: z.string().trim().min(1).max(4000) }),
  z.strictObject({
    interview: z
      .strictObject({
        startsAt: z.iso.datetime({ offset: true }),
        durationMinutes: z.number().int().min(5).max(480),
        location: z.string().trim().min(1).max(300),
        notes: z.string().trim().max(4000).default(''),
      })
      .nullable(),
  }),
]);

function parse<T>(source: unknown): T {
  return JSON.parse(String(source)) as T;
}
function absent(): never {
  throw new Problem(404, 'That record was not found in your workspace.');
}
const now = () => new Date().toISOString();
const duplicate = () =>
  new Problem(409, 'This résumé is already in this job. Check Candidates to review it.');
const active = (job: Job) => {
  if (job.status !== 'open') throw new Problem(409, 'Open this job before uploading résumés.');
};

export class Workspace {
  constructor(
    private readonly owner: string,
    private readonly db: DatabaseSync = database(),
  ) {}

  jobs() {
    const rows = this.db
      .prepare(
        `SELECT j.data, count(a.id) AS total,
      count(CASE WHEN json_extract(a.data,'$.candidate.status')='shortlisted' THEN 1 END) AS shortlisted,
      count(CASE WHEN json_extract(a.data,'$.candidate.status')='interview' THEN 1 END) AS interviews
      FROM jobs j LEFT JOIN applications a ON j.id=a.jobId WHERE j.userId=? GROUP BY j.id ORDER BY j.updated DESC`,
      )
      .all(this.owner);
    return rows.map((row) => ({
      ...parse<Job>(row.data),
      candidateCount: Number(row.total),
      shortlistedCount: Number(row.shortlisted),
      interviewCount: Number(row.interviews),
    }));
  }

  job(id: string) {
    const row = this.db.prepare('SELECT data FROM jobs WHERE id=? AND userId=?').get(id, this.owner);
    return row ? parse<Job>(row.data) : absent();
  }

  saveJob(input: unknown, id?: string) {
    const fields = jobInput.parse(input);
    return transaction(this.db, () => {
      const previous = id ? this.job(id) : null;
      const at = now();
      const job: Job = {
        ...fields,
        id: previous?.id ?? randomUUID(),
        createdAt: previous?.createdAt ?? at,
        updatedAt: at,
        candidateCount: 0,
        shortlistedCount: 0,
        interviewCount: 0,
      };
      if (!previous) {
        this.db
          .prepare('INSERT INTO jobs VALUES (?,?,?,?)')
          .run(job.id, this.owner, JSON.stringify(job), at);
      } else {
        this.db
          .prepare('UPDATE jobs SET data=?,updated=? WHERE id=? AND userId=?')
          .run(JSON.stringify(job), at, id!, this.owner);
        const criteria = (j: Job) =>
          JSON.stringify([
            j.title,
            j.requiredSkills,
            j.preferredSkills,
            j.experienceRequirement,
            j.certifications,
            j.educationRequirement,
          ]);
        if (
          criteria(previous) !== criteria(job) ||
          (previous.status !== 'open' && job.status === 'open')
        ) {
          this.refresh(job, criteria(previous) !== criteria(job));
        }
      }
      return this.jobs().find((j) => j.id === job.id)!;
    });
  }

  // Maintenance refreshes preserve user activity and timestamps.
  refreshOpenJob(id: string) {
    const job = this.job(id);
    active(job);
    if (!this.db.isTransaction) throw new Error('An upgrade transaction is required');
    return this.refresh(job, false);
  }

  private refresh(job: Job, criteriaChanged: boolean) {
    const at = now();
    let refreshed = 0,
      changed = 0;
    // Snapshot only IDs. A job can contain many long extracted documents.
    const ids = this.db.prepare('SELECT id FROM applications WHERE jobId=?').all(job.id);
    const read = this.db.prepare(
      'SELECT data,content,scoreVersion FROM applications WHERE jobId=? AND id=?',
    );
    for (const { id } of ids) {
      const row = read.get(job.id, id)!;
      if (!criteriaChanged && row.scoreVersion === scoreVersion) continue;
      const app = parse<ApplicationRecord>(row.data);
      const old = app.candidate.matchScore;
      const result = analyzeResume(String(row.content), job);
      app.candidate = {
        ...app.candidate,
        matchScore: result.matchScore,
        matchAnalysis: result.matchAnalysis,
        skills: result.skills,
        resumeSummary: result.resumeSummary,
        experienceSummary: result.experienceSummary,
        experienceYears: result.experienceYears,
      };
      refreshed++;
      if (old !== result.matchScore) changed++;
      if (criteriaChanged) {
        this.saveChange(app, 'Match recalculated after job edit', at, scoreVersion);
        continue;
      }
      this.db
        .prepare('UPDATE applications SET data=?, scoreVersion=? WHERE jobId=? AND id=?')
        .run(JSON.stringify(app), scoreVersion, job.id, app.applicationId);
    }
    return { refreshed, changed };
  }

  removeJob(id: string) {
    if (!this.db.prepare('DELETE FROM jobs WHERE id=? AND userId=?').run(id, this.owner).changes)
      absent();
  }

  applications(jobId?: string) {
    if (jobId) this.job(jobId);
    const rows = this.db
      .prepare(
        `SELECT a.data FROM applications a JOIN jobs j ON a.jobId=j.id
      WHERE j.userId=? AND (? IS NULL OR j.id=?) ORDER BY a.rowid DESC`,
      )
      .all(this.owner, jobId ?? null, jobId ?? null);
    return rows.map((row) => parse<ApplicationRecord>(row.data));
  }

  application(jobId: string, id: string): ApplicationRecord {
    const row = this.db
      .prepare(
        `SELECT a.data,a.content FROM applications a JOIN jobs j ON a.jobId=j.id
      WHERE j.userId=? AND j.id=? AND a.id=?`,
      )
      .get(this.owner, jobId, id);
    if (!row) absent();
    return { ...parse<ApplicationRecord>(row.data), resumeText: String(row.content) };
  }

  file(jobId: string, id: string) {
    const row = this.db
      .prepare(
        `SELECT f.original,json_extract(a.data,'$.resumeFileName') AS name
      FROM applications a JOIN application_files f ON f.applicationId=a.id JOIN jobs j ON a.jobId=j.id WHERE j.userId=? AND j.id=? AND a.id=?`,
      )
      .get(this.owner, jobId, id);
    if (!row) absent();
    return { name: String(row.name), bytes: row.original as Uint8Array };
  }

  async add(jobId: string, filename: string, bytes: Buffer) {
    active(this.job(jobId));
    const name = filename.trim();
    const type = name.split('.').pop()?.toLowerCase() as UploadFileType;
    if (!/^[^/\\\u0000-\u001f]+\.(pdf|docx?|txt)$/i.test(name) || name.length > 255)
      throw new Problem(400, 'Choose a PDF, DOC, DOCX or TXT file with a valid name.');
    if (!bytes.length || bytes.length > 10 * 1024 * 1024)
      throw new Problem(400, 'Choose a nonempty file up to 10 MB.');
    const digest = createHash('sha256').update(bytes).digest('hex');
    const exists = () =>
      this.db.prepare('SELECT id FROM applications WHERE jobId=? AND digest=?').get(jobId, digest);
    if (exists()) throw duplicate();
    let content: string;
    let ocr = false;
    try {
      content = await extractResume(bytes, type, () => {
        ocr = true;
      });
    } catch (error) {
      if (error instanceof ResumeExtractionError) throw new Problem(422, error.message);
      throw error;
    }
    return transaction(this.db, () => {
      // The owner may have closed, changed or deleted this role while parsing.
      const job = this.job(jobId);
      active(job);
      if (exists()) throw duplicate();
      const at = now();
      const id = randomUUID();
      const candidate = analyzeResume(content, job);
      const description = 'Résumé added';
      const app: ApplicationRecord = {
        applicationId: id,
        jobId,
        resumeFileName: name,
        resumeFileType: type,
        resumeFileSize: bytes.length,
        ocr,
        candidate: {
          ...candidate,
          id,
          applicationId: id,
          jobId,
          addedAt: at.slice(0, 10),
          addedAtLabel: new Date(at).toLocaleDateString('en-GB', { dateStyle: 'medium' }),
          sourceFileName: name,
          source: 'api-upload',
          lastActivity: description,
          status: 'new',
        },
        createdAt: at,
        updatedAt: at,
        notes: [],
        history: [{ at, description }],
      };
      this.db
        .prepare(
          'INSERT INTO applications (id,jobId,digest,data,content,scoreVersion) VALUES (?,?,?,?,?,?)',
        )
        .run(id, jobId, digest, JSON.stringify(app), content, scoreVersion);
      this.db
        .prepare('INSERT INTO application_files(applicationId,original) VALUES (?,?)')
        .run(id, bytes);
      this.touch(jobId, at);
      return app;
    });
  }

  change(jobId: string, id: string, input: unknown) {
    const action = actionInput.parse(input);
    return transaction(this.db, () => {
      const app = this.application(jobId, id);
      const at = now();
      let description: string;
      if ('contact' in action) {
        app.candidate = {
          ...app.candidate,
          ...action.contact,
          role: action.contact.role || 'Role not specified',
          location: action.contact.location || 'Not specified',
        };
        description = 'Contact details updated';
      } else if ('note' in action) {
        app.notes.unshift({ id: randomUUID(), text: action.note, createdAt: at });
        description = 'Recruiter note added';
      } else if ('status' in action) {
        if (
          app.interview &&
          action.status !== 'interview' &&
          Date.parse(app.interview.startsAt) > Date.now()
        ) {
          app.history.unshift({ at, description: 'Interview cancelled after stage change' });
          delete app.interview;
        }
        app.candidate.status = action.status;
        description = 'Stage changed to ' + action.status;
      } else if (action.interview) {
        if (['hired', 'rejected'].includes(app.candidate.status))
          throw new Problem(409, 'Reopen this application before scheduling an interview.');
        const start = Date.parse(action.interview.startsAt);
        const end = start + action.interview.durationMinutes * 60000;
        if (start <= Date.now()) throw new Problem(400, 'Choose a future interview time.');
        const others = this.db
          .prepare(
            `SELECT json_extract(a.data,'$.interview') AS current
          FROM applications a JOIN jobs j ON j.id=a.jobId
          WHERE j.userId=? AND a.id!=? AND json_extract(a.data,'$.interview') IS NOT NULL`,
          )
          .all(this.owner, id);
        for (const row of others) {
          const other = parse<NonNullable<ApplicationRecord['interview']>>(row.current);
          const existing = Date.parse(other.startsAt);
          if (existing < end && start < existing + other.durationMinutes * 60000)
            throw new Problem(409, 'This overlaps another interview. Choose a different time.');
        }
        description = app.interview ? 'Interview rescheduled' : 'Interview scheduled';
        app.interview = { ...action.interview, startsAt: new Date(start).toISOString() };
        app.candidate.status = 'interview';
      } else {
        if (!app.interview) throw new Problem(409, 'There is no interview to cancel.');
        delete app.interview;
        app.candidate.status = 'shortlisted';
        description = 'Interview cancelled';
      }
      this.saveChange(app, description, at);
      this.touch(jobId, at);
      return app;
    });
  }

  removeApplication(jobId: string, id: string) {
    transaction(this.db, () => {
      this.application(jobId, id);
      this.db.prepare('DELETE FROM applications WHERE jobId=? AND id=?').run(jobId, id);
      this.touch(jobId, now());
    });
  }

  private saveChange(app: ApplicationRecord, description: string, at: string, version?: string) {
    app.updatedAt = at;
    app.history.unshift({ at, description });
    app.candidate.lastActivity = description;
    this.db
      .prepare(
        'UPDATE applications SET data=?,scoreVersion=coalesce(?,scoreVersion) WHERE id=? AND jobId=?',
      )
      .run(
        JSON.stringify({ ...app, resumeText: undefined }),
        version ?? null,
        app.applicationId,
        app.jobId,
      );
  }
  private touch(id: string, at: string) {
    this.db
      .prepare("UPDATE jobs SET updated=?, data=json_set(data,'$.updatedAt',?) WHERE id=? AND userId=?")
      .run(at, at, id, this.owner);
  }
}
