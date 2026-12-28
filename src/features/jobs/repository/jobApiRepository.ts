import type { Job, JobFormValues } from '@/types';

interface JobApiMutationResult {
  ok: boolean;
  job?: Job;
  error?: string;
}

export async function createJob(values: JobFormValues): Promise<JobApiMutationResult> {
  return mutateJob('/api/jobs', values, 'POST');
}

export async function updateJob(
  jobId: string,
  values: JobFormValues
): Promise<JobApiMutationResult> {
  return mutateJob(`/api/jobs/${encodeURIComponent(jobId)}`, values, 'PUT');
}

async function mutateJob(
  url: string,
  values: JobFormValues,
  method: 'POST' | 'PUT'
): Promise<JobApiMutationResult> {
  try {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toJobPayload(values)),
    });
    const body: unknown = await response.json().catch(() => null);

    if (!response.ok || !isRecord(body) || body.ok !== true || !isRecord(body.data)) {
      return {
        ok: false,
        error: readApiErrorMessage(body) ?? 'The job could not be saved.',
      };
    }

    return {
      ok: true,
      job: body.data.job as Job,
    };
  } catch {
    return {
      ok: false,
      error: 'The Phase 6 job API is unavailable. The job was not saved.',
    };
  }
}

function toJobPayload(values: JobFormValues) {
  return {
    title: values.title.trim(),
    department: values.department.trim() || 'Unassigned',
    location: values.location.trim() || 'Not specified',
    employmentType: values.employmentType,
    description: values.description.trim(),
    responsibilities: parseList(values.responsibilities),
    requiredSkills: parseList(values.requiredSkills),
    preferredSkills: parseList(values.preferredSkills),
    experienceRequirement: values.experienceRequirement.trim(),
    educationRequirement:
      values.educationRequirement.trim() || 'Not specified for this job.',
    certifications: parseList(values.certifications),
    otherCriteria: parseList(values.otherCriteria),
    status: values.status,
  };
}

function parseList(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function readApiErrorMessage(body: unknown) {
  if (!isRecord(body) || !isRecord(body.error)) {
    return undefined;
  }

  return typeof body.error.message === 'string' ? body.error.message : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
