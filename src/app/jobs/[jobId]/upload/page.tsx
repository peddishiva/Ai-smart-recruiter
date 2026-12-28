import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { demoJobs } from '@/data/demo';
import UploadResumesWorkspace from '@/features/uploads/components/UploadResumesWorkspace';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

interface JobUploadPageProps {
  params: Promise<{
    jobId: string;
  }>;
}

export function generateStaticParams() {
  return demoJobs.map((job) => ({
    jobId: job.id,
  }));
}

export async function generateMetadata({ params }: JobUploadPageProps): Promise<Metadata> {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  return {
    title: job ? `Upload resumes for ${job.title} | AI Smart Recruiter` : 'Upload resumes',
  };
}

export default async function JobUploadPage({ params }: JobUploadPageProps) {
  const { jobId } = await params;
  const job = await recruitingRepository.getJob(jobId);

  if (!job) {
    notFound();
  }

  const applications = await recruitingRepository.listApplicationsByJob(job.id);

  return <UploadResumesWorkspace job={job} initialApplications={applications} />;
}
