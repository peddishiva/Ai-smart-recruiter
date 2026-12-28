import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoJobs } from '@/data/demo';
import CandidatesWorkspace from '@/features/candidates/components/CandidatesWorkspace';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

interface JobCandidatesPageProps {
  params: Promise<{
    jobId: string;
  }>;
}

export function generateStaticParams() {
  return demoJobs.map((job) => ({
    jobId: job.id,
  }));
}

export async function generateMetadata({ params }: JobCandidatesPageProps): Promise<Metadata> {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  return {
    title: job ? `${job.title} candidates | AI Smart Recruiter` : 'Candidates',
  };
}

export default async function JobCandidatesPage({ params }: JobCandidatesPageProps) {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  if (!job) {
    notFound();
  }

  const applications = await recruitingRepository.listApplicationsByJob(job.id);

  return (
    <CandidatesWorkspace
      candidates={[]}
      job={job}
      candidateBaseHref={`/jobs/${job.id}/candidates`}
      uploadHref={`/jobs/${job.id}/upload`}
      initialApplications={applications}
    />
  );
}
