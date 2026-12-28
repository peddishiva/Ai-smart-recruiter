import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { DEFAULT_JOB_ID, demoCandidates, getCandidatesForJob } from '@/data/demo';
import PersistentCandidateDetailResolver from '@/features/applications/components/PersistentCandidateDetailResolver';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

interface CandidateDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export function generateStaticParams() {
  return getCandidatesForJob(DEFAULT_JOB_ID).map((candidate) => ({
    id: candidate.id,
  }));
}

export async function generateMetadata({
  params,
}: CandidateDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const application = await recruitingRepository.getApplicationForJob(DEFAULT_JOB_ID, id);

  if (!application) {
    return {
      title: 'Application | AI Smart Recruiter',
      description: 'Default-job API-backed demo application detail.',
    };
  }

  return {
    title: `${application.candidate.name} | AI Smart Recruiter`,
    description: `${application.candidate.name} demo match analysis for ${application.candidate.role}.`,
  };
}

export default async function CandidateDetailPage({ params }: CandidateDetailPageProps) {
  const { id } = await params;
  const application = await recruitingRepository.getApplicationForJob(DEFAULT_JOB_ID, id);

  if (!application) {
    const jobScopedCandidate = demoCandidates.find((item) => item.id === id);

    if (jobScopedCandidate) {
      redirect(`/jobs/${jobScopedCandidate.jobId}/candidates/${jobScopedCandidate.id}`);
    }

    const jobs = await recruitingRepository.listJobs();

    for (const job of jobs) {
      if (job.id === DEFAULT_JOB_ID) {
        continue;
      }

      const jobApplication = await recruitingRepository.getApplicationForJob(job.id, id);

      if (jobApplication) {
        redirect(`/jobs/${job.id}/candidates/${id}`);
      }
    }

    const defaultJob = await recruitingRepository.getJob(DEFAULT_JOB_ID);

    if (!defaultJob) {
      notFound();
    }

    return (
      <PersistentCandidateDetailResolver
        jobId={DEFAULT_JOB_ID}
        candidateId={id}
        backHref="/candidates"
        backLabel="Back to Candidates"
        jobTitle={defaultJob.title}
      />
    );
  }

  const job = await recruitingRepository.getJob(application.jobId);

  return (
    <PersistentCandidateDetailResolver
      jobId={application.jobId}
      candidateId={id}
      initialApplication={application}
      backHref="/candidates"
      backLabel="Back to Candidates"
      jobTitle={job?.title}
    />
  );
}
