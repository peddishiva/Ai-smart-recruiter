import { DEFAULT_JOB_ID } from '@/data/demo';
import UploadResumesWorkspace from '@/features/uploads/components/UploadResumesWorkspace';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export default async function UploadResumesPage() {
  const job = await recruitingRepository.getJob(DEFAULT_JOB_ID);

  if (!job) {
    return null;
  }

  const applications = await recruitingRepository.listApplicationsByJob(job.id);

  return <UploadResumesWorkspace job={job} initialApplications={applications} legacy />;
}
