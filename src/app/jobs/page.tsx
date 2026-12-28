import { Briefcase } from 'lucide-react';
import { Button, PageHeader } from '@/components/ui';
import JobsListClient from '@/features/jobs/components/JobsListClient';
import { recruitingRepository } from '@/server/recruiting/recruitingRepository';

export default async function JobsPage() {
  const jobs = await recruitingRepository.listJobs();

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Create / manage jobs"
          title="Jobs"
          description="Create job profiles, review hiring criteria, and open a job-scoped recruiting workspace. Phase 6 stores development jobs in the server JSON database."
          actions={
            <Button
              href="/jobs/create"
              variant="primary"
              icon={<Briefcase className="h-4 w-4" aria-hidden="true" />}
            >
              Create Job
            </Button>
          }
        />

        <JobsListClient jobs={jobs} />
      </div>
    </div>
  );
}
