import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui';
import { demoJobs } from '@/data/demo';
import JobForm from '@/features/jobs/components/JobForm';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

interface EditJobPageProps {
  params: Promise<{
    jobId: string;
  }>;
}

export function generateStaticParams() {
  return demoJobs.map((job) => ({
    jobId: job.id,
  }));
}

export async function generateMetadata({ params }: EditJobPageProps): Promise<Metadata> {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  if (!job) {
    return {
      title: 'Edit job | AI Smart Recruiter',
    };
  }

  return {
    title: `Edit ${job.title} | AI Smart Recruiter`,
  };
}

export default async function EditJobPage({ params }: EditJobPageProps) {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  if (!job) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Job setup"
          title={`Edit ${job.title}`}
          description="Update the job profile through the Phase 6 server API. Candidate applications remain scoped to this job."
        />

        <JobForm mode="edit" initialJob={job} />
      </div>
    </div>
  );
}
