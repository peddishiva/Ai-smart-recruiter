import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import Module from 'node:module';
import path from 'node:path';
import test from 'node:test';
import type { ApplicationRecord } from '../../src/types';
import type { JobInput } from '../../src/server/recruiting/validation';

const distRoot = path.resolve(__dirname, '..', '..');
const originalResolveFilename = (
  Module as unknown as {
    _resolveFilename: (
      request: string,
      parent: NodeJS.Module | null,
      isMain: boolean,
      options?: unknown
    ) => string;
  }
)._resolveFilename;

(
  Module as unknown as {
    _resolveFilename: (
      request: string,
      parent: NodeJS.Module | null,
      isMain: boolean,
      options?: unknown
    ) => string;
  }
)._resolveFilename = function resolvePhase6Alias(
  request,
  parent,
  isMain,
  options
) {
  if (request.startsWith('@/')) {
    return originalResolveFilename(
      path.join(distRoot, 'src', request.slice(2)),
      parent,
      isMain,
      options
    );
  }

  return originalResolveFilename(request, parent, isMain, options);
};

const routeDbPath = path.join(distRoot, 'db', 'phase6-route.local-db.json');
process.env.AI_SMART_RECRUITER_DB_PATH = routeDbPath;
rmSync(routeDbPath, { force: true });

async function loadPhase6Modules() {
  const repositoryModule = await import('@/server/recruiting/recruitingRepository');
  const jobsRoute = await import('@/app/api/jobs/route');
  const jobRoute = await import('@/app/api/jobs/[jobId]/route');
  const applicationsRoute = await import('@/app/api/jobs/[jobId]/applications/route');
  const applicationDetailRoute = await import(
    '@/app/api/jobs/[jobId]/applications/[applicationId]/route'
  );
  const statusRoute = await import(
    '@/app/api/jobs/[jobId]/applications/[applicationId]/status/route'
  );

  return {
    RecruitingRepository: repositoryModule.RecruitingRepository,
    jobsRoute,
    jobRoute,
    applicationsRoute,
    applicationDetailRoute,
    statusRoute,
  };
}

function dbPath(name: string) {
  const filePath = path.join(distRoot, 'db', `${name}.local-db.json`);
  rmSync(filePath, { force: true });
  return filePath;
}

const validJobInput: JobInput = {
  title: 'QA Automation Engineer',
  department: 'Quality Engineering',
  location: 'Remote',
  employmentType: 'full-time',
  description: 'Build reliable API and workflow verification for recruiting software.',
  responsibilities: ['Own API checks', 'Improve release confidence'],
  requiredSkills: ['TypeScript', 'Testing', 'APIs'],
  preferredSkills: ['Playwright'],
  experienceRequirement: '4+ years testing production systems.',
  educationRequirement: 'Equivalent engineering experience.',
  certifications: [],
  otherCriteria: ['Comfortable with CI'],
  status: 'open',
};

function cloneApplication(
  seed: ApplicationRecord,
  overrides: Partial<ApplicationRecord> = {}
): ApplicationRecord {
  const applicationId = overrides.applicationId ?? `${seed.applicationId}-phase6`;
  const resumeFileName = overrides.resumeFileName ?? `phase6-${seed.resumeFileName}`;
  const resumeFileKey = overrides.resumeFileKey ?? `phase6:${resumeFileName}`;

  return {
    ...seed,
    ...overrides,
    applicationId,
    uploadItemId: overrides.uploadItemId ?? `${seed.uploadItemId}-phase6`,
    resumeFileName,
    resumeFileSize: overrides.resumeFileSize ?? seed.resumeFileSize + 1024,
    resumeFileKey,
    source: 'api-upload',
    candidate: {
      ...seed.candidate,
      ...overrides.candidate,
      id: overrides.candidate?.id ?? `${seed.candidate.id}-phase6`,
      applicationId,
      source: 'api-upload',
      sourceFileName: resumeFileName,
    },
  };
}

test('repository seeds jobs/applications and persists job create/update across re-instantiation', async () => {
  const { RecruitingRepository } = await loadPhase6Modules();
  const filePath = dbPath('job-persistence');
  const repository = RecruitingRepository.forFile(filePath);
  const seededJobs = await repository.listJobs();

  assert.ok(seededJobs.length >= 4);
  assert.ok(seededJobs.some((job) => job.id === 'frontend-developer'));

  const createdJob = await repository.createJob(validJobInput);
  assert.equal(createdJob.title, validJobInput.title);

  const updatedJob = await repository.updateJob(createdJob.id, {
    ...validJobInput,
    title: 'QA Automation Lead',
    requiredSkills: ['TypeScript', 'Testing', 'APIs', 'CI'],
  });

  assert.equal(updatedJob.title, 'QA Automation Lead');
  assert.deepEqual(updatedJob.requiredSkills, ['TypeScript', 'Testing', 'APIs', 'CI']);

  const restartedRepository = RecruitingRepository.forFile(filePath);
  const restartedJob = await restartedRepository.getJob(createdJob.id);

  assert.equal(restartedJob?.title, 'QA Automation Lead');
});

test('repository creates, lists, gets, serializes, and updates a job-scoped application', async () => {
  const { RecruitingRepository } = await loadPhase6Modules();
  const filePath = dbPath('application-persistence');
  const repository = RecruitingRepository.forFile(filePath);
  const [seed] = await repository.listApplicationsByJob('frontend-developer');
  const applicationInput = cloneApplication(seed, {
    applicationId: 'app-frontend-phase6-created',
    resumeFileName: 'Sarah-Frontend-Phase6.pdf',
    resumeFileSize: 4096,
    resumeFileKey: 'phase6:sarah:frontend',
    candidate: {
      ...seed.candidate,
      id: 'candidate-frontend-phase6-created',
      name: 'Sarah Phase6',
    },
  });

  const createdApplication = await repository.createApplication(
    'frontend-developer',
    applicationInput
  );

  assert.equal(createdApplication.jobId, 'frontend-developer');
  assert.equal(createdApplication.source, 'api-upload');
  assert.equal(createdApplication.analysisProvenance, 'demo-generated');

  const listedApplications = await repository.listApplicationsByJob('frontend-developer');
  assert.ok(
    listedApplications.some(
      (application) => application.applicationId === createdApplication.applicationId
    )
  );

  const byApplicationId = await repository.getApplicationForJob(
    'frontend-developer',
    createdApplication.applicationId
  );
  const byCandidateId = await repository.getApplicationForJob(
    'frontend-developer',
    createdApplication.candidate.id
  );

  assert.equal(byApplicationId?.candidate.name, 'Sarah Phase6');
  assert.equal(byCandidateId?.applicationId, createdApplication.applicationId);

  const updatedApplication = await repository.updateApplicationStatus(
    'frontend-developer',
    createdApplication.applicationId,
    'shortlisted'
  );

  assert.equal(updatedApplication?.candidate.status, 'shortlisted');

  const restartedRepository = RecruitingRepository.forFile(filePath);
  const persistedApplication = await restartedRepository.getApplicationForJob(
    'frontend-developer',
    createdApplication.applicationId
  );

  assert.deepEqual(
    persistedApplication?.candidate.matchAnalysis,
    createdApplication.candidate.matchAnalysis
  );
  assert.equal(persistedApplication?.candidate.status, 'shortlisted');
});

test('repository enforces job isolation, wrong-job not-found behavior, and duplicate handling', async () => {
  const { RecruitingRepository } = await loadPhase6Modules();
  const repository = RecruitingRepository.forFile(dbPath('job-isolation'));
  const [frontendSeed] = await repository.listApplicationsByJob('frontend-developer');
  const frontendSarah = cloneApplication(frontendSeed, {
    applicationId: 'app-sarah-frontend-isolation',
    resumeFileName: 'Sarah-Isolation.pdf',
    resumeFileSize: 2048,
    resumeFileKey: 'phase6:sarah:same-file',
    candidate: {
      ...frontendSeed.candidate,
      id: 'candidate-sarah-frontend-isolation',
      name: 'Sarah Johnson',
    },
  });
  const backendSarah = cloneApplication(frontendSeed, {
    applicationId: 'app-sarah-backend-isolation',
    jobId: 'backend-developer',
    resumeFileName: 'Sarah-Isolation.pdf',
    resumeFileSize: 2048,
    resumeFileKey: 'phase6:sarah:same-file',
    candidate: {
      ...frontendSeed.candidate,
      id: 'candidate-sarah-backend-isolation',
      jobId: 'backend-developer',
      name: 'Sarah Johnson',
    },
  });

  await repository.createApplication('frontend-developer', frontendSarah);
  await repository.createApplication('backend-developer', backendSarah);

  const frontendApplications = await repository.listApplicationsByJob('frontend-developer');
  const backendApplications = await repository.listApplicationsByJob('backend-developer');

  assert.ok(
    frontendApplications.some(
      (application) => application.applicationId === 'app-sarah-frontend-isolation'
    )
  );
  assert.ok(
    !frontendApplications.some(
      (application) => application.applicationId === 'app-sarah-backend-isolation'
    )
  );
  assert.ok(
    backendApplications.some(
      (application) => application.applicationId === 'app-sarah-backend-isolation'
    )
  );

  assert.equal(
    await repository.getApplicationForJob(
      'backend-developer',
      'app-sarah-frontend-isolation'
    ),
    undefined
  );

  await assert.rejects(
    () => repository.createApplication('frontend-developer', frontendSarah),
    /already exists/
  );
});

test('repository validates missing jobs, invalid application payloads, and invalid statuses', async () => {
  const { RecruitingRepository } = await loadPhase6Modules();
  const repository = RecruitingRepository.forFile(dbPath('validation'));

  await assert.rejects(() => repository.requireJob('missing-job'), /Job was not found/);
  await assert.rejects(
    () => repository.createJob({ ...validJobInput, requiredSkills: [] }),
    /Job payload/
  );
  await assert.rejects(
    () => repository.createApplication('frontend-developer', { resumeFileName: 'bad.pdf' }),
    /Application payload/
  );

  const [seed] = await repository.listApplicationsByJob('frontend-developer');

  await assert.rejects(
    () =>
      repository.updateApplicationStatus(
        'frontend-developer',
        seed.applicationId,
        'maybe' as never
      ),
    /Application status/
  );
});

test('route handlers return structured JSON for job and application API contracts', async () => {
  const {
    jobsRoute,
    jobRoute,
    applicationsRoute,
    applicationDetailRoute,
    statusRoute,
  } = await loadPhase6Modules();
  const jobsResponse = await jobsRoute.GET();
  const jobsBody = await jobsResponse.json();

  assert.equal(jobsBody.ok, true);
  assert.ok(jobsBody.data.jobs.length >= 4);

  const createJobResponse = await jobsRoute.POST(
    new Request('http://localhost/api/jobs', {
      method: 'POST',
      body: JSON.stringify({ ...validJobInput, title: 'Route Contract Engineer' }),
      headers: { 'Content-Type': 'application/json' },
    })
  );
  const createJobBody = await createJobResponse.json();

  assert.equal(createJobResponse.status, 201);
  assert.equal(createJobBody.ok, true);

  const jobId = createJobBody.data.job.id as string;
  const getJobResponse = await jobRoute.GET(
    new Request(`http://localhost/api/jobs/${jobId}`),
    { params: Promise.resolve({ jobId }) }
  );
  const getJobBody = await getJobResponse.json();

  assert.equal(getJobBody.ok, true);
  assert.equal(getJobBody.data.job.title, 'Route Contract Engineer');

  const updateJobResponse = await jobRoute.PUT(
    new Request(`http://localhost/api/jobs/${jobId}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...validJobInput,
        title: 'Route Contract Lead',
        requiredSkills: ['TypeScript', 'Testing', 'APIs', 'Validation'],
      }),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ jobId }) }
  );
  const updateJobBody = await updateJobResponse.json();

  assert.equal(updateJobBody.ok, true);
  assert.equal(updateJobBody.data.job.title, 'Route Contract Lead');

  const deleteJobResponse = await jobRoute.DELETE(
    new Request(`http://localhost/api/jobs/${jobId}`, { method: 'DELETE' }),
    { params: Promise.resolve({ jobId }) }
  );
  const deleteJobBody = await deleteJobResponse.json();

  assert.equal(deleteJobBody.ok, true);

  const applicationsResponse = await applicationsRoute.GET(
    new Request('http://localhost/api/jobs/frontend-developer/applications'),
    { params: Promise.resolve({ jobId: 'frontend-developer' }) }
  );
  const applicationsBody = await applicationsResponse.json();
  const seedApplication = applicationsBody.data.applications[0] as ApplicationRecord;

  assert.equal(applicationsBody.ok, true);

  const routeApplicationInput = cloneApplication(seedApplication, {
    applicationId: 'app-route-contract-created',
    resumeFileName: 'route-contract-created.pdf',
    resumeFileSize: 10001,
    resumeFileKey: 'phase6:route-contract-created',
    candidate: {
      ...seedApplication.candidate,
      id: 'candidate-route-contract-created',
      name: 'Route Contract Candidate',
    },
  });
  const createApplicationResponse = await applicationsRoute.POST(
    new Request('http://localhost/api/jobs/frontend-developer/applications', {
      method: 'POST',
      body: JSON.stringify(routeApplicationInput),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ jobId: 'frontend-developer' }) }
  );
  const createApplicationBody = await createApplicationResponse.json();

  assert.equal(createApplicationResponse.status, 201);
  assert.equal(createApplicationBody.ok, true);
  assert.equal(createApplicationBody.data.application.jobId, 'frontend-developer');

  const duplicateApplicationResponse = await applicationsRoute.POST(
    new Request('http://localhost/api/jobs/frontend-developer/applications', {
      method: 'POST',
      body: JSON.stringify(routeApplicationInput),
      headers: { 'Content-Type': 'application/json' },
    }),
    { params: Promise.resolve({ jobId: 'frontend-developer' }) }
  );
  const duplicateApplicationBody = await duplicateApplicationResponse.json();

  assert.equal(duplicateApplicationResponse.status, 409);
  assert.equal(duplicateApplicationBody.ok, false);
  assert.equal(duplicateApplicationBody.error.code, 'duplicate_application');

  const detailResponse = await applicationDetailRoute.GET(
    new Request(
      `http://localhost/api/jobs/frontend-developer/applications/${seedApplication.applicationId}`
    ),
    {
      params: Promise.resolve({
        jobId: 'frontend-developer',
        applicationId: seedApplication.applicationId,
      }),
    }
  );
  const detailBody = await detailResponse.json();

  assert.equal(detailBody.ok, true);
  assert.equal(detailBody.data.application.jobId, 'frontend-developer');

  const wrongJobDetailResponse = await applicationDetailRoute.GET(
    new Request(
      `http://localhost/api/jobs/backend-developer/applications/${seedApplication.applicationId}`
    ),
    {
      params: Promise.resolve({
        jobId: 'backend-developer',
        applicationId: seedApplication.applicationId,
      }),
    }
  );
  const wrongJobDetailBody = await wrongJobDetailResponse.json();

  assert.equal(wrongJobDetailResponse.status, 404);
  assert.equal(wrongJobDetailBody.ok, false);
  assert.equal(wrongJobDetailBody.error.code, 'not_found');

  const statusResponse = await statusRoute.PATCH(
    new Request(
      `http://localhost/api/jobs/frontend-developer/applications/${seedApplication.applicationId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'rejected' }),
        headers: { 'Content-Type': 'application/json' },
      }
    ),
    {
      params: Promise.resolve({
        jobId: 'frontend-developer',
        applicationId: seedApplication.applicationId,
      }),
    }
  );
  const statusBody = await statusResponse.json();

  assert.equal(statusBody.ok, true);
  assert.equal(statusBody.data.application.candidate.status, 'rejected');

  const invalidStatusResponse = await statusRoute.PATCH(
    new Request(
      `http://localhost/api/jobs/frontend-developer/applications/${seedApplication.applicationId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'invalid' }),
        headers: { 'Content-Type': 'application/json' },
      }
    ),
    {
      params: Promise.resolve({
        jobId: 'frontend-developer',
        applicationId: seedApplication.applicationId,
      }),
    }
  );
  const invalidStatusBody = await invalidStatusResponse.json();

  assert.equal(invalidStatusResponse.status, 400);
  assert.equal(invalidStatusBody.ok, false);
  assert.equal(invalidStatusBody.error.code, 'invalid_status');

  const badJsonResponse = await jobsRoute.POST(
    new Request('http://localhost/api/jobs', {
      method: 'POST',
      body: '{bad',
      headers: { 'Content-Type': 'application/json' },
    })
  );
  const badJsonBody = await badJsonResponse.json();

  assert.equal(badJsonResponse.status, 400);
  assert.deepEqual(badJsonBody, {
    ok: false,
    error: {
      code: 'bad_json',
      message: 'Request body must be valid JSON.',
    },
  });
});
