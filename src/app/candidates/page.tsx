import { DEFAULT_JOB_ID } from '@/data/demo';
import CandidatesWorkspace from '@/features/candidates/components/CandidatesWorkspace';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export default async function CandidatesPage() {
  const job = await recruitingRepository.getJob(DEFAULT_JOB_ID);

  if (!job) {
    return null;
  }

  const applications = await recruitingRepository.listApplicationsByJob(job.id);

  return (
    <CandidatesWorkspace
      candidates={[]}
      job={job}
      candidateBaseHref="/candidates"
      uploadHref="/upload-resumes"
      initialApplications={applications}
      legacy
    />
  );
}
