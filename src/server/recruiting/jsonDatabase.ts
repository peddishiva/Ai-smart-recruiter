import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { ApplicationRecord, Candidate, Job } from '@/types';
import { demoCandidates, demoJobs } from '@/data/demo';
import { RecruitingError } from './errors';
import { normalizeStoredApplication, normalizeStoredJob } from './validation';

export interface RecruitingDatabase {
  version: 1;
  jobs: Job[];
  applications: ApplicationRecord[];
  updatedAt: string;
}

export interface JsonRecruitingDatabaseOptions {
  filePath?: string;
}

export class JsonRecruitingDatabase {
  private readonly filePath: string;

  constructor(options: JsonRecruitingDatabaseOptions = {}) {
    this.filePath = resolveDatabasePath(options.filePath);
  }

  get path() {
    return this.filePath;
  }

  async read() {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      return parseDatabase(raw);
    } catch (error) {
      if (isNodeError(error) && error.code === 'ENOENT') {
        const seeded = createSeedDatabase();
        await this.write(seeded);
        return seeded;
      }

      if (error instanceof RecruitingError) {
        throw error;
      }

      throw new RecruitingError(
        500,
        'database_error',
        'The recruiting data store could not be read.'
      );
    }
  }

  async write(database: RecruitingDatabase) {
    try {
      const nextDatabase = {
        ...database,
        updatedAt: new Date().toISOString(),
      };
      const directory = path.dirname(this.filePath);
      const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`;

      await mkdir(directory, { recursive: true });
      await writeFile(temporaryPath, `${JSON.stringify(nextDatabase, null, 2)}\n`, 'utf8');
      await rename(temporaryPath, this.filePath);
    } catch {
      throw new RecruitingError(
        500,
        'database_error',
        'The recruiting data store could not be written.'
      );
    }
  }
}

export function resolveDatabasePath(filePath = process.env.AI_SMART_RECRUITER_DB_PATH) {
  return filePath
    ? path.resolve(filePath)
    : path.join(process.cwd(), '.data', 'ai-smart-recruiter-db.json');
}

export function createSeedDatabase(): RecruitingDatabase {
  const applications = demoCandidates.map(candidateToApplication);
  const jobs = demoJobs.map((job) => withApplicationCounts(job, applications));

  return {
    version: 1,
    jobs,
    applications,
    updatedAt: new Date().toISOString(),
  };
}

function parseDatabase(raw: string): RecruitingDatabase {
  try {
    const parsed: unknown = JSON.parse(raw);

    if (!isRecord(parsed) || parsed.version !== 1) {
      throw new RecruitingError(
        500,
        'database_error',
        'The recruiting data store has an unsupported schema version.'
      );
    }

    const jobs = Array.isArray(parsed.jobs)
      ? parsed.jobs
          .map((job) => normalizeStoredJob(job))
          .filter((job): job is Job => Boolean(job))
      : [];
    const applications = Array.isArray(parsed.applications)
      ? parsed.applications
          .map((application) => normalizeStoredApplication(application))
          .filter((application): application is ApplicationRecord => Boolean(application))
      : [];

    if (!Array.isArray(parsed.jobs) || !Array.isArray(parsed.applications)) {
      throw new RecruitingError(
        500,
        'database_error',
        'The recruiting data store is missing required collections.'
      );
    }

    return {
      version: 1,
      jobs: jobs.map((job) => withApplicationCounts(job, applications)),
      applications,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof RecruitingError) {
      throw error;
    }

    throw new RecruitingError(
      500,
      'database_error',
      'The recruiting data store contains invalid JSON.'
    );
  }
}

function candidateToApplication(candidate: Candidate): ApplicationRecord {
  const applicationId = candidate.applicationId ?? `seed-app-${candidate.jobId}-${candidate.id}`;
  const resumeFileName = `${candidate.name.replace(/\s+/g, '-')}-${candidate.jobId}-demo.pdf`;
  const createdAt = `${candidate.addedAt}T09:00:00.000Z`;
  const seededCandidate: Candidate = {
    ...candidate,
    applicationId,
    source: 'api-seed',
    sourceFileName: resumeFileName,
  };

  return {
    applicationId,
    jobId: candidate.jobId,
    uploadItemId: `seed-upload-${candidate.jobId}-${candidate.id}`,
    resumeFileName,
    resumeFileSize: 0,
    resumeFileType: 'pdf',
    resumeFileKey: `seed:${candidate.jobId}:${candidate.id}`,
    candidate: seededCandidate,
    createdAt,
    updatedAt: createdAt,
    source: 'api-seed',
    analysisProvenance: 'demo-generated',
    processingStatus: 'completed',
  };
}

export function withApplicationCounts(job: Job, applications: ApplicationRecord[]): Job {
  const jobApplications = applications.filter((application) => application.jobId === job.id);

  return {
    ...job,
    candidateCount: jobApplications.length,
    shortlistedCount: jobApplications.filter(
      (application) => application.candidate.status === 'shortlisted'
    ).length,
    interviewCount: jobApplications.filter(
      (application) => application.candidate.status === 'interview'
    ).length,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && 'code' in error;
}
