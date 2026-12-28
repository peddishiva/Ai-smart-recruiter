import type {
  Candidate,
  CandidateStatus,
  DemoApplicationRecord,
  EvidenceCategory,
  ScoreBreakdownCategory,
  UploadFileType,
  UploadQueueStatus,
} from '@/types';

export const APPLICATION_STORAGE_KEY = 'ai-smart-recruiter:applications:v1';

export interface ApplicationReadResult {
  applications: DemoApplicationRecord[];
  warning?: string;
}

export interface ApplicationMutationResult {
  ok: boolean;
  applications: DemoApplicationRecord[];
  application?: DemoApplicationRecord;
  duplicate?: DemoApplicationRecord;
  error?: string;
  warning?: string;
}

export interface ApplicationRepository {
  list(): Promise<ApplicationReadResult>;
  listByJob(jobId: string): Promise<ApplicationReadResult>;
  getById(applicationIdOrCandidateId: string): Promise<DemoApplicationRecord | undefined>;
  getByIdForJob(
    jobId: string,
    applicationIdOrCandidateId: string
  ): Promise<DemoApplicationRecord | undefined>;
  findDuplicate(
    jobId: string,
    resumeFileKey: string
  ): Promise<DemoApplicationRecord | undefined>;
  create(application: DemoApplicationRecord): Promise<ApplicationMutationResult>;
  update(application: DemoApplicationRecord): Promise<ApplicationMutationResult>;
  delete(applicationId: string): Promise<ApplicationMutationResult>;
  updateStatus(
    jobId: string,
    applicationId: string,
    status: CandidateStatus
  ): Promise<ApplicationMutationResult>;
}

interface SyncApplicationRepository {
  list(): ApplicationReadResult;
  listByJob(jobId: string): ApplicationReadResult;
  getById(applicationIdOrCandidateId: string): DemoApplicationRecord | undefined;
  getByIdForJob(
    jobId: string,
    applicationIdOrCandidateId: string
  ): DemoApplicationRecord | undefined;
  findDuplicate(jobId: string, resumeFileKey: string): DemoApplicationRecord | undefined;
  create(application: DemoApplicationRecord): ApplicationMutationResult;
  update(application: DemoApplicationRecord): ApplicationMutationResult;
  delete(applicationId: string): ApplicationMutationResult;
  updateStatus(applicationId: string, status: CandidateStatus): ApplicationMutationResult;
}

const candidateStatuses = new Set<CandidateStatus>([
  'new',
  'reviewing',
  'shortlisted',
  'rejected',
  'interview',
  'hired',
]);

const uploadFileTypes = new Set<UploadFileType>(['pdf', 'doc', 'docx']);
const processingStatuses = new Set<UploadQueueStatus>([
  'queued',
  'uploading',
  'validating',
  'parsing',
  'analyzing',
  'matching',
  'completed',
  'failed',
]);
const scoreBreakdownCategories = new Set<ScoreBreakdownCategory>([
  'skills',
  'experience',
  'education',
  'domain',
  'delivery',
]);
const evidenceCategories = new Set<EvidenceCategory>([
  'skills',
  'experience',
  'education',
  'impact',
  'risk',
]);

export function createLocalStorageApplicationRepository(): SyncApplicationRepository {
  return {
    list,
    listByJob,
    getById,
    getByIdForJob,
    findDuplicate,
    create,
    update,
    delete: deleteApplication,
    updateStatus,
  };
}

export function createApiApplicationRepository(
  fetcher: typeof fetch = fetch,
  fallbackRepository = createLocalStorageApplicationRepository()
): ApplicationRepository {
  return {
    async list() {
      try {
        const jobsResponse = await fetchJson<{ jobs: Array<{ id: string }> }>(
          fetcher,
          '/api/jobs'
        );

        if (!jobsResponse.ok) {
          return {
            applications: [],
            warning: jobsResponse.error ?? 'The API could not list jobs.',
          };
        }

        const applicationResults = await Promise.all(
          jobsResponse.data.jobs.map((job) => this.listByJob(job.id))
        );

        return {
          applications: applicationResults.flatMap((result) => result.applications),
          warning: applicationResults.find((result) => result.warning)?.warning,
        };
      } catch {
        return fallbackRead(
          fallbackRepository.list(),
          'The Phase 6 API is unavailable, so browser-local demo applications are being shown.'
        );
      }
    },

    async listByJob(jobId: string) {
      try {
        const response = await fetchJson<{ applications: DemoApplicationRecord[] }>(
          fetcher,
          `/api/jobs/${encodeURIComponent(jobId)}/applications`
        );

        if (!response.ok) {
          return {
            applications: [],
            warning: response.error ?? 'The API could not list applications for this job.',
          };
        }

        return { applications: response.data.applications };
      } catch {
        return fallbackRead(
          fallbackRepository.listByJob(jobId),
          'The Phase 6 API is unavailable, so browser-local demo applications are being shown for this job.'
        );
      }
    },

    async getById(applicationIdOrCandidateId: string) {
      return (await this.list()).applications.find(
        (application) =>
          application.applicationId === applicationIdOrCandidateId ||
          application.candidate.id === applicationIdOrCandidateId
      );
    },

    async getByIdForJob(jobId: string, applicationIdOrCandidateId: string) {
      try {
        const response = await fetchJson<{ application: DemoApplicationRecord }>(
          fetcher,
          `/api/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(
            applicationIdOrCandidateId
          )}`
        );

        if (!response.ok) {
          return undefined;
        }

        return response.data.application;
      } catch {
        return fallbackRepository.getByIdForJob(jobId, applicationIdOrCandidateId);
      }
    },

    async findDuplicate(jobId: string, resumeFileKey: string) {
      const result = await this.listByJob(jobId);

      return result.applications.find(
        (application) => application.resumeFileKey === resumeFileKey
      );
    },

    async create(application: DemoApplicationRecord) {
      try {
        const response = await fetchJson<{ application: DemoApplicationRecord }>(
          fetcher,
          `/api/jobs/${encodeURIComponent(application.jobId)}/applications`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(application),
          }
        );

        if (!response.ok) {
          return {
            ok: false,
            applications: (await this.listByJob(application.jobId)).applications,
            error: response.error ?? 'The API could not save this application.',
          };
        }

        return {
          ok: true,
          applications: (await this.listByJob(application.jobId)).applications,
          application: response.data.application,
        };
      } catch {
        const fallbackResult = fallbackRepository.create({
          ...application,
          source: 'persistent-upload',
          candidate: {
            ...application.candidate,
            source: 'persistent-upload',
          },
        });

        return {
          ...fallbackResult,
          warning:
            fallbackResult.warning ??
            'The Phase 6 API is unavailable. This application was saved only to browser-local demo fallback storage.',
        };
      }
    },

    async update(application: DemoApplicationRecord) {
      const fallbackResult = fallbackRepository.update(application);

      return {
        ...fallbackResult,
        ok: false,
        error:
          'Full application updates are not exposed by the Phase 6 API. Use job edits or status updates.',
      };
    },

    async delete(applicationId: string) {
      const fallbackResult = fallbackRepository.delete(applicationId);

      return {
        ...fallbackResult,
        ok: false,
        error: 'Application deletion is not exposed by the Phase 6 API.',
      };
    },

    async updateStatus(jobId: string, applicationId: string, status: CandidateStatus) {
      try {
        const response = await fetchJson<{ application: DemoApplicationRecord }>(
          fetcher,
          `/api/jobs/${encodeURIComponent(jobId)}/applications/${encodeURIComponent(
            applicationId
          )}/status`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          }
        );

        if (!response.ok) {
          return {
            ok: false,
            applications: (await this.listByJob(jobId)).applications,
            error: response.error ?? 'The API could not update this status.',
          };
        }

        return {
          ok: true,
          applications: (await this.listByJob(jobId)).applications,
          application: response.data.application,
        };
      } catch {
        const fallbackResult = fallbackRepository.updateStatus(applicationId, status);

        return {
          ...fallbackResult,
          warning:
            fallbackResult.warning ??
            'The Phase 6 API is unavailable. This status was saved only to browser-local demo fallback storage.',
        };
      }
    },
  };
}

type ApiResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error?: string;
      status: number;
    };

async function fetchJson<T>(
  fetcher: typeof fetch,
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<ApiResult<T>> {
  const response = await fetcher(input, init);
  const body = await response.json().catch(() => null);

  if (!response.ok || !isObject(body) || body.ok !== true) {
    return {
      ok: false,
      status: response.status,
      error: readApiErrorMessage(body),
    };
  }

  return {
    ok: true,
    data: body.data as T,
  };
}

function fallbackRead(result: ApplicationReadResult, warning: string): ApplicationReadResult {
  return {
    applications: result.applications,
    warning: result.warning ?? warning,
  };
}

function readApiErrorMessage(body: unknown) {
  if (!isObject(body) || !isObject(body.error)) {
    return undefined;
  }

  return readString(body.error.message) || undefined;
}

function list(): ApplicationReadResult {
  return readApplications();
}

function listByJob(jobId: string): ApplicationReadResult {
  const result = readApplications();

  return {
    applications: result.applications.filter((application) => application.jobId === jobId),
    warning: result.warning,
  };
}

function getById(applicationIdOrCandidateId: string) {
  return readApplications().applications.find(
    (application) =>
      application.applicationId === applicationIdOrCandidateId ||
      application.candidate.id === applicationIdOrCandidateId
  );
}

function getByIdForJob(jobId: string, applicationIdOrCandidateId: string) {
  return readApplications().applications.find(
    (application) =>
      application.jobId === jobId &&
      (application.applicationId === applicationIdOrCandidateId ||
        application.candidate.id === applicationIdOrCandidateId)
  );
}

function findDuplicate(jobId: string, resumeFileKey: string) {
  return readApplications().applications.find(
    (application) =>
      application.jobId === jobId && application.resumeFileKey === resumeFileKey
  );
}

function create(application: DemoApplicationRecord): ApplicationMutationResult {
  const normalizedApplication = normalizeApplicationRecord(application);

  if (!normalizedApplication) {
    return {
      ok: false,
      applications: readApplications().applications,
      error: 'This demo application record is incomplete and was not saved.',
    };
  }

  const readResult = readApplications();
  const duplicate = readResult.applications.find(
    (storedApplication) =>
      storedApplication.applicationId === normalizedApplication.applicationId ||
      isSameJobResume(storedApplication, normalizedApplication)
  );

  if (duplicate) {
    return {
      ok: false,
      applications: readResult.applications,
      duplicate,
      error:
        'A completed demo application for this resume already exists for the active job.',
      warning: readResult.warning,
    };
  }

  const applications = [normalizedApplication, ...readResult.applications];
  const writeResult = writeApplications(applications);

  if (!writeResult.ok) {
    return {
      ok: false,
      applications: readResult.applications,
      error: writeResult.error,
      warning: readResult.warning,
    };
  }

  return {
    ok: true,
    applications,
    application: normalizedApplication,
    warning: readResult.warning,
  };
}

function update(application: DemoApplicationRecord): ApplicationMutationResult {
  const normalizedApplication = normalizeApplicationRecord(application);
  const readResult = readApplications();

  if (!normalizedApplication) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This demo application record is incomplete and was not saved.',
      warning: readResult.warning,
    };
  }

  const existingApplication = readResult.applications.find(
    (item) => item.applicationId === normalizedApplication.applicationId
  );

  if (!existingApplication) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This demo application no longer exists in persistent storage.',
      warning: readResult.warning,
    };
  }

  if (existingApplication.jobId !== normalizedApplication.jobId) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This application belongs to another job and was not changed.',
      warning: readResult.warning,
    };
  }

  const applications = readResult.applications.map((item) =>
    item.applicationId === normalizedApplication.applicationId ? normalizedApplication : item
  );
  const writeResult = writeApplications(applications);

  if (!writeResult.ok) {
    return {
      ok: false,
      applications: readResult.applications,
      error: writeResult.error,
      warning: readResult.warning,
    };
  }

  return {
    ok: true,
    applications,
    application: normalizedApplication,
    warning: readResult.warning,
  };
}

function deleteApplication(applicationId: string): ApplicationMutationResult {
  const readResult = readApplications();
  const applications = readResult.applications.filter(
    (application) => application.applicationId !== applicationId
  );

  if (applications.length === readResult.applications.length) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This demo application no longer exists in persistent storage.',
      warning: readResult.warning,
    };
  }

  const writeResult = writeApplications(applications);

  if (!writeResult.ok) {
    return {
      ok: false,
      applications: readResult.applications,
      error: writeResult.error,
      warning: readResult.warning,
    };
  }

  return {
    ok: true,
    applications,
    warning: readResult.warning,
  };
}

function updateStatus(
  applicationId: string,
  status: CandidateStatus
): ApplicationMutationResult {
  const readResult = readApplications();

  if (!candidateStatuses.has(status)) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This status is not valid for demo applications.',
      warning: readResult.warning,
    };
  }

  const existingApplication = readResult.applications.find(
    (application) => application.applicationId === applicationId
  );

  if (!existingApplication) {
    return {
      ok: false,
      applications: readResult.applications,
      error: 'This demo application no longer exists in persistent storage.',
      warning: readResult.warning,
    };
  }

  const now = new Date().toISOString();
  const updatedApplication: DemoApplicationRecord = {
    ...existingApplication,
    updatedAt: now,
    candidate: {
      ...existingApplication.candidate,
      status,
      lastActivity: `Status changed to ${status} in persistent demo storage`,
    },
  };

  return update(updatedApplication);
}

function readApplications(): ApplicationReadResult {
  const storage = getStorage();

  if (!storage) {
    return {
      applications: [],
      warning:
        'Browser storage is unavailable, so completed uploads cannot be persisted in this session.',
    };
  }

  const rawApplications = storage.getItem(APPLICATION_STORAGE_KEY);

  if (!rawApplications) {
    return { applications: [] };
  }

  try {
    const parsedApplications: unknown = JSON.parse(rawApplications);

    if (!Array.isArray(parsedApplications)) {
      return {
        applications: [],
        warning:
          'Saved demo application data was not in the expected format and was ignored.',
      };
    }

    const applications = parsedApplications
      .map((application) => normalizeApplicationRecord(application))
      .filter((application): application is DemoApplicationRecord => Boolean(application));
    const invalidCount = parsedApplications.length - applications.length;

    return {
      applications,
      warning:
        invalidCount > 0
          ? `${invalidCount} saved demo application record${
              invalidCount === 1 ? '' : 's'
            } could not be read and were ignored.`
          : undefined,
    };
  } catch {
    return {
      applications: [],
      warning:
        'Saved demo application data could not be read and was ignored for this session.',
    };
  }
}

function writeApplications(applications: DemoApplicationRecord[]) {
  const storage = getStorage();

  if (!storage) {
    return {
      ok: false,
      error:
        'Browser storage is unavailable, so this demo application was not persisted.',
    };
  }

  try {
    storage.setItem(APPLICATION_STORAGE_KEY, JSON.stringify(applications));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage rejected this save. The demo application was not persisted.',
    };
  }
}

function getStorage() {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeApplicationRecord(value: unknown): DemoApplicationRecord | null {
  if (!isObject(value)) {
    return null;
  }

  const applicationId = readString(value.applicationId);
  const jobId = readString(value.jobId);
  const uploadItemId = readString(value.uploadItemId);
  const resumeFileName = readString(value.resumeFileName ?? value.fileName);
  const resumeFileSize = readNumber(value.resumeFileSize ?? value.fileSize);
  const resumeFileType = readUploadFileType(value.resumeFileType ?? value.fileType);
  const resumeFileKey = readString(value.resumeFileKey);
  const createdAt = readString(value.createdAt);
  const updatedAt = readString(value.updatedAt) || createdAt;
  const source = readApplicationSource(value.source) ?? 'persistent-upload';

  if (
    !applicationId ||
    !jobId ||
    !uploadItemId ||
    !resumeFileName ||
    !Number.isFinite(resumeFileSize) ||
    !resumeFileType ||
    !resumeFileKey ||
    !createdAt
  ) {
    return null;
  }

  const candidate = normalizeCandidateRecord(value.candidate, {
    applicationId,
    jobId,
    resumeFileName,
    source,
  });

  if (!candidate) {
    return null;
  }

  return {
    applicationId,
    jobId,
    uploadItemId,
    resumeFileName,
    resumeFileSize,
    resumeFileType,
    resumeFileKey,
    candidate,
    createdAt,
    updatedAt,
    source,
    analysisProvenance:
      value.analysisProvenance === 'demo-generated' ? 'demo-generated' : undefined,
    processingStatus: readProcessingStatus(value.processingStatus),
    processingError: readString(value.processingError) || undefined,
  };
}

function normalizeCandidateRecord(
  value: unknown,
  fallback: {
    applicationId: string;
    jobId: string;
    resumeFileName: string;
    source: DemoApplicationRecord['source'];
  }
): Candidate | null {
  if (!isObject(value)) {
    return null;
  }

  const id = readString(value.id);
  const name = readString(value.name);
  const role = readString(value.role);
  const location = readString(value.location);
  const experienceYears = readNumber(value.experienceYears);
  const experienceSummary = readString(value.experienceSummary);
  const education = readString(value.education);
  const certifications = readOptionalStringArray(value.certifications);
  const skills = readStringArray(value.skills);
  const status = readCandidateStatus(value.status);
  const matchScore = readNumber(value.matchScore);
  const addedAt = readString(value.addedAt);
  const addedAtLabel = readString(value.addedAtLabel);
  const lastActivity = readString(value.lastActivity);
  const resumeSummary = readString(value.resumeSummary);
  const matchAnalysis = normalizeMatchAnalysis(value.matchAnalysis);

  if (
    !id ||
    !name ||
    !role ||
    !location ||
    !Number.isFinite(experienceYears) ||
    !experienceSummary ||
    !education ||
    !skills ||
    !status ||
    !Number.isFinite(matchScore) ||
    !addedAt ||
    !addedAtLabel ||
    !lastActivity ||
    !resumeSummary ||
    !matchAnalysis
  ) {
    return null;
  }

  return {
    id,
    applicationId: fallback.applicationId,
    jobId: fallback.jobId,
    name,
    role,
    location,
    experienceYears,
    experienceSummary,
    education,
    certifications,
    skills,
    status,
    matchScore,
    addedAt,
    addedAtLabel,
    lastActivity,
    resumeSummary,
    matchAnalysis,
    source: readCandidateSource(value.source) ?? fallback.source,
    sourceFileName: readString(value.sourceFileName) || fallback.resumeFileName,
  };
}

function normalizeMatchAnalysis(value: unknown): Candidate['matchAnalysis'] | null {
  if (!isObject(value)) {
    return null;
  }

  const summary = readString(value.summary);
  const requiredSkillsMatched = readNumber(value.requiredSkillsMatched);
  const requiredSkillsTotal = readNumber(value.requiredSkillsTotal);
  const scoreBreakdown = normalizeScoreBreakdown(value.scoreBreakdown);
  const matchedSkills = readStringArray(value.matchedSkills);
  const missingSkills = readStringArray(value.missingSkills);
  const weakerAreas = readStringArray(value.weakerAreas);
  const strengths = readStringArray(value.strengths);
  const gaps = readStringArray(value.gaps);
  const evidence = normalizeEvidence(value.evidence);
  const recommendation = normalizeRecommendation(value.recommendation);

  if (
    !summary ||
    !Number.isFinite(requiredSkillsMatched) ||
    !Number.isFinite(requiredSkillsTotal) ||
    !scoreBreakdown ||
    !matchedSkills ||
    !missingSkills ||
    !weakerAreas ||
    !strengths ||
    !gaps ||
    !evidence ||
    !recommendation
  ) {
    return null;
  }

  return {
    summary,
    requiredSkillsMatched,
    requiredSkillsTotal,
    scoreBreakdown,
    matchedSkills,
    missingSkills,
    weakerAreas,
    strengths,
    gaps,
    evidence,
    recommendation,
  };
}

function normalizeScoreBreakdown(value: unknown): Candidate['matchAnalysis']['scoreBreakdown'] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value.map((item) => {
    if (!isObject(item)) {
      return null;
    }

    const id = readString(item.id);
    const label = readString(item.label);
    const score = readNumber(item.score);
    const maxScore = readNumber(item.maxScore);
    const description = readString(item.description);

    if (
      !scoreBreakdownCategories.has(id as ScoreBreakdownCategory) ||
      !label ||
      !Number.isFinite(score) ||
      !Number.isFinite(maxScore) ||
      !description
    ) {
      return null;
    }

    return {
      id: id as ScoreBreakdownCategory,
      label,
      score,
      maxScore,
      description,
    };
  });

  return items.every(Boolean)
    ? (items as Candidate['matchAnalysis']['scoreBreakdown'])
    : null;
}

function normalizeEvidence(value: unknown): Candidate['matchAnalysis']['evidence'] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value.map((item) => {
    if (!isObject(item)) {
      return null;
    }

    const id = readString(item.id);
    const category = readString(item.category);
    const title = readString(item.title);
    const detail = readString(item.detail);

    if (!id || !evidenceCategories.has(category as EvidenceCategory) || !title || !detail) {
      return null;
    }

    return {
      id,
      category: category as EvidenceCategory,
      title,
      detail,
    };
  });

  return items.every(Boolean) ? (items as Candidate['matchAnalysis']['evidence']) : null;
}

function normalizeRecommendation(
  value: unknown
): Candidate['matchAnalysis']['recommendation'] | null {
  if (!isObject(value)) {
    return null;
  }

  const decision = readString(value.decision);
  const title = readString(value.title);
  const reason = readString(value.reason);
  const nextStep = readString(value.nextStep);

  if (
    !['technical-interview', 'recruiter-screen', 'hold', 'reject'].includes(decision) ||
    !title ||
    !reason ||
    !nextStep
  ) {
    return null;
  }

  return {
    decision: decision as Candidate['matchAnalysis']['recommendation']['decision'],
    title,
    reason,
    nextStep,
  };
}

function readCandidateStatus(value: unknown): CandidateStatus | undefined {
  return typeof value === 'string' && candidateStatuses.has(value as CandidateStatus)
    ? (value as CandidateStatus)
    : undefined;
}

function readUploadFileType(value: unknown): UploadFileType | undefined {
  return typeof value === 'string' && uploadFileTypes.has(value as UploadFileType)
    ? (value as UploadFileType)
    : undefined;
}

function readProcessingStatus(value: unknown): UploadQueueStatus | undefined {
  return typeof value === 'string' && processingStatuses.has(value as UploadQueueStatus)
    ? (value as UploadQueueStatus)
    : undefined;
}

function readApplicationSource(value: unknown): DemoApplicationRecord['source'] | undefined {
  return value === 'api-seed' || value === 'api-upload' || value === 'persistent-upload'
    ? value
    : undefined;
}

function readCandidateSource(value: unknown): Candidate['source'] | undefined {
  return value === 'demo-seed' ||
    value === 'api-seed' ||
    value === 'api-upload' ||
    value === 'persistent-upload'
    ? value
    : undefined;
}

function readString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function readNumber(value: unknown) {
  return typeof value === 'number' ? value : Number.NaN;
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return null;
  }

  const strings = value.filter((item): item is string => typeof item === 'string');

  return strings.length === value.length ? strings : null;
}

function readOptionalStringArray(value: unknown) {
  if (value === undefined) {
    return undefined;
  }

  const strings = readStringArray(value);

  return strings ?? undefined;
}

function isSameJobResume(
  firstApplication: DemoApplicationRecord,
  secondApplication: DemoApplicationRecord
) {
  return (
    firstApplication.jobId === secondApplication.jobId &&
    (firstApplication.resumeFileKey === secondApplication.resumeFileKey ||
      getResumeIdentity(firstApplication) === getResumeIdentity(secondApplication))
  );
}

function getResumeIdentity(application: DemoApplicationRecord) {
  return `${application.resumeFileName.trim().toLowerCase()}-${application.resumeFileSize}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export const applicationRepository = createApiApplicationRepository();
