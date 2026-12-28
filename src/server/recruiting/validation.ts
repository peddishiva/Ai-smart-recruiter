import type {
  ApplicationRecord,
  Candidate,
  CandidateStatus,
  EmploymentType,
  EvidenceCategory,
  Job,
  JobStatus,
  MatchAnalysis,
  ScoreBreakdownCategory,
  UploadFileType,
  UploadQueueStatus,
} from '@/types';
import { RecruitingError } from './errors';

const candidateStatuses = new Set<CandidateStatus>([
  'new',
  'reviewing',
  'shortlisted',
  'rejected',
  'interview',
  'hired',
]);

const jobStatuses = new Set<JobStatus>(['draft', 'open', 'paused', 'closed']);
const employmentTypes = new Set<EmploymentType>([
  'full-time',
  'part-time',
  'contract',
  'internship',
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
const scoreCategories = new Set<ScoreBreakdownCategory>([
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
const recommendationDecisions = new Set<MatchAnalysis['recommendation']['decision']>([
  'technical-interview',
  'recruiter-screen',
  'hold',
  'reject',
]);

export interface JobInput {
  title: string;
  department: string;
  location: string;
  employmentType: EmploymentType;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  experienceRequirement: string;
  educationRequirement: string;
  certifications: string[];
  otherCriteria: string[];
  status: JobStatus;
}

export function normalizeStoredJob(value: unknown): Job | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = readString(value.id);
  const createdAt = readString(value.createdAt);
  const updatedAt = readString(value.updatedAt);
  const input = normalizeJobInput(value);

  if (!id || !createdAt || !updatedAt || !input) {
    return null;
  }

  return {
    id,
    ...input,
    createdAt,
    updatedAt,
    candidateCount: readFiniteNumber(value.candidateCount) ?? 0,
    shortlistedCount: readFiniteNumber(value.shortlistedCount) ?? 0,
    interviewCount: readFiniteNumber(value.interviewCount) ?? 0,
  };
}

export function requireJobInput(value: unknown): JobInput {
  const input = normalizeJobInput(value);

  if (!input) {
    throw new RecruitingError(
      400,
      'invalid_job',
      'Job payload must include title, description, required skills, employment type, and status.'
    );
  }

  return input;
}

function normalizeJobInput(value: unknown): JobInput | null {
  if (!isRecord(value)) {
    return null;
  }

  const title = readString(value.title);
  const department = readString(value.department) || 'Unassigned';
  const location = readString(value.location) || 'Not specified';
  const employmentType = readEmploymentType(value.employmentType);
  const description = readString(value.description);
  const responsibilities = readStringArray(value.responsibilities) ?? [];
  const requiredSkills = readStringArray(value.requiredSkills);
  const preferredSkills = readStringArray(value.preferredSkills) ?? [];
  const experienceRequirement = readString(value.experienceRequirement);
  const educationRequirement =
    readString(value.educationRequirement) || 'Not specified for this job.';
  const certifications = readStringArray(value.certifications) ?? [];
  const otherCriteria = readStringArray(value.otherCriteria) ?? [];
  const status = readJobStatus(value.status) ?? 'draft';

  if (
    !title ||
    !description ||
    !employmentType ||
    !experienceRequirement ||
    !requiredSkills ||
    requiredSkills.length === 0
  ) {
    return null;
  }

  return {
    title,
    department,
    location,
    employmentType,
    description,
    responsibilities,
    requiredSkills,
    preferredSkills,
    experienceRequirement,
    educationRequirement,
    certifications,
    otherCriteria,
    status,
  };
}

export function requireCandidateStatus(value: unknown): CandidateStatus {
  const status = readCandidateStatus(value);

  if (!status) {
    throw new RecruitingError(
      400,
      'invalid_status',
      'Application status must be one of new, reviewing, shortlisted, rejected, interview, or hired.',
      'status'
    );
  }

  return status;
}

export function normalizeStoredApplication(value: unknown): ApplicationRecord | null {
  return normalizeApplicationRecord(value, { mode: 'stored' });
}

export function requireApplicationInput(
  value: unknown,
  jobId: string,
  fallbackId: string
): ApplicationRecord {
  const application = normalizeApplicationRecord(value, {
    mode: 'input',
    jobId,
    fallbackId,
  });

  if (!application) {
    throw new RecruitingError(
      400,
      'invalid_application',
      'Application payload must include resume metadata, candidate fields, status, and match analysis.'
    );
  }

  return {
    ...application,
    jobId,
    candidate: {
      ...application.candidate,
      jobId,
      applicationId: application.applicationId,
      source: application.source,
    },
  };
}

function normalizeApplicationRecord(
  value: unknown,
  options: { mode: 'stored' } | { mode: 'input'; jobId: string; fallbackId: string }
): ApplicationRecord | null {
  if (!isRecord(value)) {
    return null;
  }

  const now = new Date().toISOString();
  const applicationId =
    readString(value.applicationId) ||
    (options.mode === 'input' ? `app-${options.jobId}-${options.fallbackId}` : '');
  const jobId =
    options.mode === 'input' ? options.jobId : readString(value.jobId);
  const uploadItemId =
    readString(value.uploadItemId) ||
    (options.mode === 'input' ? `upload-${options.jobId}-${options.fallbackId}` : '');
  const resumeFileName = readString(value.resumeFileName ?? value.fileName);
  const resumeFileSize = readFiniteNumber(value.resumeFileSize ?? value.fileSize);
  const resumeFileType = readUploadFileType(value.resumeFileType ?? value.fileType);
  const resumeFileKey =
    readString(value.resumeFileKey) ||
    getResumeIdentity(resumeFileName, resumeFileSize ?? 0);
  const createdAt = readString(value.createdAt) || now;
  const updatedAt = readString(value.updatedAt) || createdAt;
  const source =
    options.mode === 'stored' ? readApplicationSource(value.source) : 'api-upload';
  const processingStatus =
    readProcessingStatus(value.processingStatus) ??
    (options.mode === 'input' ? 'completed' : undefined);
  const processingError = readString(value.processingError) || undefined;

  if (
    !applicationId ||
    !jobId ||
    !uploadItemId ||
    !resumeFileName ||
    resumeFileSize === undefined ||
    !resumeFileType ||
    !resumeFileKey ||
    !source
  ) {
    return null;
  }

  const candidate = normalizeCandidate(value.candidate, {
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
    analysisProvenance: 'demo-generated',
    processingStatus,
    processingError,
  };
}

function normalizeCandidate(
  value: unknown,
  fallback: {
    applicationId: string;
    jobId: string;
    resumeFileName: string;
    source: ApplicationRecord['source'];
  }
): Candidate | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = readString(value.id);
  const name = readString(value.name);
  const role = readString(value.role);
  const location = readString(value.location);
  const experienceYears = readFiniteNumber(value.experienceYears);
  const experienceSummary = readString(value.experienceSummary);
  const education = readString(value.education);
  const certifications = readStringArray(value.certifications) ?? [];
  const skills = readStringArray(value.skills);
  const status = readCandidateStatus(value.status);
  const matchScore = readFiniteNumber(value.matchScore);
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
    experienceYears === undefined ||
    !experienceSummary ||
    !education ||
    !skills ||
    !status ||
    matchScore === undefined ||
    matchScore < 0 ||
    matchScore > 100 ||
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
    source: fallback.source,
    sourceFileName: readString(value.sourceFileName) || fallback.resumeFileName,
  };
}

function normalizeMatchAnalysis(value: unknown): MatchAnalysis | null {
  if (!isRecord(value)) {
    return null;
  }

  const summary = readString(value.summary);
  const requiredSkillsMatched = readFiniteNumber(value.requiredSkillsMatched);
  const requiredSkillsTotal = readFiniteNumber(value.requiredSkillsTotal);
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
    requiredSkillsMatched === undefined ||
    requiredSkillsTotal === undefined ||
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

function normalizeScoreBreakdown(value: unknown): MatchAnalysis['scoreBreakdown'] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value.map((item) => {
    if (!isRecord(item)) {
      return null;
    }

    const id = readString(item.id);
    const label = readString(item.label);
    const score = readFiniteNumber(item.score);
    const maxScore = readFiniteNumber(item.maxScore);
    const description = readString(item.description);

    if (
      !scoreCategories.has(id as ScoreBreakdownCategory) ||
      !label ||
      score === undefined ||
      maxScore === undefined ||
      maxScore <= 0 ||
      score < 0 ||
      score > maxScore ||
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

  return items.every(Boolean) ? (items as MatchAnalysis['scoreBreakdown']) : null;
}

function normalizeEvidence(value: unknown): MatchAnalysis['evidence'] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value.map((item) => {
    if (!isRecord(item)) {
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

  return items.every(Boolean) ? (items as MatchAnalysis['evidence']) : null;
}

function normalizeRecommendation(value: unknown): MatchAnalysis['recommendation'] | null {
  if (!isRecord(value)) {
    return null;
  }

  const decision = readString(value.decision);
  const title = readString(value.title);
  const reason = readString(value.reason);
  const nextStep = readString(value.nextStep);

  if (
    !recommendationDecisions.has(
      decision as MatchAnalysis['recommendation']['decision']
    ) ||
    !title ||
    !reason ||
    !nextStep
  ) {
    return null;
  }

  return {
    decision: decision as MatchAnalysis['recommendation']['decision'],
    title,
    reason,
    nextStep,
  };
}

export function getResumeIdentity(fileName: string, fileSize: number) {
  return `${fileName.trim().toLowerCase()}-${fileSize}`;
}

export function isSameJobResume(first: ApplicationRecord, second: ApplicationRecord) {
  return (
    first.jobId === second.jobId &&
    (first.resumeFileKey === second.resumeFileKey ||
      getResumeIdentity(first.resumeFileName, first.resumeFileSize) ===
        getResumeIdentity(second.resumeFileName, second.resumeFileSize))
  );
}

function readApplicationSource(value: unknown): ApplicationRecord['source'] | undefined {
  return value === 'api-seed' || value === 'api-upload' || value === 'persistent-upload'
    ? value
    : undefined;
}

function readCandidateStatus(value: unknown): CandidateStatus | undefined {
  return typeof value === 'string' && candidateStatuses.has(value as CandidateStatus)
    ? (value as CandidateStatus)
    : undefined;
}

function readJobStatus(value: unknown): JobStatus | undefined {
  return typeof value === 'string' && jobStatuses.has(value as JobStatus)
    ? (value as JobStatus)
    : undefined;
}

function readEmploymentType(value: unknown): EmploymentType | undefined {
  return typeof value === 'string' && employmentTypes.has(value as EmploymentType)
    ? (value as EmploymentType)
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

function readString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return null;
  }

  const strings = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);

  return strings.length === value.length ? strings : null;
}

function readFiniteNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
