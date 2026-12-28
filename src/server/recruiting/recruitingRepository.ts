import { randomUUID } from 'node:crypto';
import type { ApplicationRecord, Job } from '@/types';
import { RecruitingError } from './errors';
import {
  JsonRecruitingDatabase,
  type JsonRecruitingDatabaseOptions,
  withApplicationCounts,
} from './jsonDatabase';
import {
  isSameJobResume,
  requireApplicationInput,
  requireCandidateStatus,
  requireJobInput,
} from './validation';

export class RecruitingRepository {
  constructor(private readonly database = new JsonRecruitingDatabase()) {}

  static forFile(filePath: string) {
    return new RecruitingRepository(new JsonRecruitingDatabase({ filePath }));
  }

  static fromOptions(options: JsonRecruitingDatabaseOptions = {}) {
    return new RecruitingRepository(new JsonRecruitingDatabase(options));
  }

  async listJobs() {
    const database = await this.database.read();
    return database.jobs.map((job) => withApplicationCounts(job, database.applications));
  }

  async getJob(jobId: string) {
    const database = await this.database.read();
    const job = database.jobs.find((item) => item.id === jobId);

    return job ? withApplicationCounts(job, database.applications) : undefined;
  }

  async requireJob(jobId: string) {
    const job = await this.getJob(jobId);

    if (!job) {
      throw new RecruitingError(404, 'not_found', 'Job was not found.');
    }

    return job;
  }

  async createJob(inputValue: unknown) {
    const input = requireJobInput(inputValue);
    const database = await this.database.read();
    const now = new Date().toISOString();
    const id = uniqueJobId(input.title, database.jobs);
    const job: Job = {
      id,
      ...input,
      createdAt: now,
      updatedAt: now,
      candidateCount: 0,
      shortlistedCount: 0,
      interviewCount: 0,
    };

    await this.database.write({
      ...database,
      jobs: [job, ...database.jobs],
    });

    return job;
  }

  async updateJob(jobId: string, inputValue: unknown) {
    const input = requireJobInput(inputValue);
    const database = await this.database.read();
    const existingJob = database.jobs.find((job) => job.id === jobId);

    if (!existingJob) {
      throw new RecruitingError(404, 'not_found', 'Job was not found.');
    }

    const updatedJob: Job = {
      ...existingJob,
      ...input,
      updatedAt: new Date().toISOString(),
    };

    await this.database.write({
      ...database,
      jobs: database.jobs.map((job) => (job.id === jobId ? updatedJob : job)),
    });

    return withApplicationCounts(updatedJob, database.applications);
  }

  async deleteJob(jobId: string) {
    const database = await this.database.read();
    const existingJob = database.jobs.find((job) => job.id === jobId);

    if (!existingJob) {
      throw new RecruitingError(404, 'not_found', 'Job was not found.');
    }

    await this.database.write({
      ...database,
      jobs: database.jobs.filter((job) => job.id !== jobId),
      applications: database.applications.filter(
        (application) => application.jobId !== jobId
      ),
    });

    return withApplicationCounts(existingJob, database.applications);
  }

  async listApplicationsByJob(jobId: string) {
    await this.requireJob(jobId);
    const database = await this.database.read();

    return database.applications.filter((application) => application.jobId === jobId);
  }

  async getApplicationForJob(jobId: string, applicationIdOrCandidateId: string) {
    await this.requireJob(jobId);
    const database = await this.database.read();

    return database.applications.find(
      (application) =>
        application.jobId === jobId &&
        (application.applicationId === applicationIdOrCandidateId ||
          application.candidate.id === applicationIdOrCandidateId)
    );
  }

  async requireApplicationForJob(jobId: string, applicationIdOrCandidateId: string) {
    const application = await this.getApplicationForJob(jobId, applicationIdOrCandidateId);

    if (!application) {
      throw new RecruitingError(404, 'not_found', 'Application was not found for this job.');
    }

    return application;
  }

  async createApplication(jobId: string, inputValue: unknown) {
    await this.requireJob(jobId);

    const fallbackId = randomUUID().slice(0, 8);
    const normalizedApplication = requireApplicationInput(inputValue, jobId, fallbackId);
    const database = await this.database.read();
    const duplicate = database.applications.find(
      (application) =>
        application.applicationId === normalizedApplication.applicationId ||
        isSameJobResume(application, normalizedApplication)
    );

    if (duplicate) {
      throw new RecruitingError(
        409,
        'duplicate_application',
        'An application for this resume already exists for the requested job.'
      );
    }

    const now = new Date().toISOString();
    const application: ApplicationRecord = {
      ...normalizedApplication,
      createdAt: now,
      updatedAt: now,
      source: 'api-upload',
      analysisProvenance: 'demo-generated',
      processingStatus: normalizedApplication.processingStatus ?? 'completed',
      candidate: {
        ...normalizedApplication.candidate,
        jobId,
        applicationId: normalizedApplication.applicationId,
        source: 'api-upload',
      },
    };

    await this.database.write({
      ...database,
      applications: [application, ...database.applications],
      jobs: database.jobs.map((job) =>
        job.id === jobId ? { ...job, updatedAt: now } : job
      ),
    });

    return application;
  }

  async updateApplicationStatus(
    jobId: string,
    applicationIdOrCandidateId: string,
    statusValue: unknown
  ) {
    const status = requireCandidateStatus(statusValue);
    await this.requireApplicationForJob(jobId, applicationIdOrCandidateId);

    const database = await this.database.read();
    const now = new Date().toISOString();
    let updatedApplication: ApplicationRecord | undefined;

    const applications = database.applications.map((application) => {
      if (
        application.jobId !== jobId ||
        (application.applicationId !== applicationIdOrCandidateId &&
          application.candidate.id !== applicationIdOrCandidateId)
      ) {
        return application;
      }

      updatedApplication = {
        ...application,
        updatedAt: now,
        candidate: {
          ...application.candidate,
          status,
          lastActivity: `Status changed to ${status} through the Phase 6 API`,
        },
      };

      return updatedApplication;
    });

    await this.database.write({
      ...database,
      applications,
      jobs: database.jobs.map((job) =>
        job.id === jobId ? { ...job, updatedAt: now } : job
      ),
    });

    return updatedApplication;
  }
}

export const recruitingRepository = new RecruitingRepository();

function uniqueJobId(title: string, jobs: Job[]) {
  const base = slugify(title) || 'job';
  const existingIds = new Set(jobs.map((job) => job.id));

  if (!existingIds.has(base)) {
    return base;
  }

  let suffix = 2;
  while (existingIds.has(`${base}-${suffix}`)) {
    suffix += 1;
  }

  return `${base}-${suffix}`;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
