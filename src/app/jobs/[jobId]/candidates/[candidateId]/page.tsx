import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoCandidates } from '@/data/demo';
import PersistentCandidateDetailResolver from '@/features/applications/components/PersistentCandidateDetailResolver';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

interface JobCandidateDetailPageProps {
  params: Promise<{
    jobId: string;
    candidateId: string;
  }>;
}

export function generateStaticParams() {
  return demoCandidates.map((candidate) => ({
    jobId: candidate.jobId,
    candidateId: candidate.id,
  }));
}

export async function generateMetadata({
  params,
}: JobCandidateDetailPageProps): Promise<Metadata> {
  const { jobId, candidateId } = await params;
  const job = await recruitingRepository.getJob(jobId);
  const application = job
    ? await recruitingRepository.getApplicationForJob(jobId, candidateId)
    : undefined;

  if (!job) {
    return {
      title: 'Candidate not found | AI Smart Recruiter',
    };
  }

  if (!application) {
    return {
      title: `${job.title} application | AI Smart Recruiter`,
      description: `API-backed demo application detail for ${job.title}.`,
    };
  }

  return {
    title: `${application.candidate.name} for ${job.title} | AI Smart Recruiter`,
    description: `${application.candidate.name} demo match analysis for ${job.title}.`,
  };
}

export default async function JobCandidateDetailPage({
  params,
}: JobCandidateDetailPageProps) {
  const { jobId, candidateId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  if (!job) {
    notFound();
  }

  const application = await recruitingRepository.getApplicationForJob(job.id, candidateId);

  if (!application) {
    notFound();
  }

  return (
    <PersistentCandidateDetailResolver
      jobId={job.id}
      candidateId={candidateId}
      initialApplication={application}
      backHref={`/jobs/${job.id}/candidates`}
      backLabel={`Back to ${job.title} Candidates`}
      jobTitle={job.title}
    />
  );
}
