'use client';

import Link from 'next/link';
import { ArrowLeft, Loader2, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, EmptyState, PageHeader } from '@/components/ui';
import CandidateDetailWorkspace from '@/features/candidates/components/CandidateDetailWorkspace';
import { useDemoApplications } from '@/features/uploads/components/DemoApplicationProvider';
import type { CandidateStatus, DemoApplicationRecord } from '@/types';

interface PersistentCandidateDetailResolverProps {
  jobId: string;
  candidateId: string;
  backHref: string;
  backLabel: string;
  jobTitle?: string;
  initialApplication?: DemoApplicationRecord;
}

export default function PersistentCandidateDetailResolver({
  jobId,
  candidateId,
  backHref,
  backLabel,
  jobTitle,
  initialApplication,
}: PersistentCandidateDetailResolverProps) {
  const {
    hydrated,
    storageWarning,
    getApplicationForJob,
    loadApplicationForJob,
    primeApplicationsForJob,
    updateApplicationStatus,
  } = useDemoApplications();
  const [loading, setLoading] = useState(!initialApplication);
  const application = getApplicationForJob(jobId, candidateId) ?? initialApplication;

  useEffect(() => {
    if (initialApplication) {
      primeApplicationsForJob(jobId, [initialApplication]);
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    void loadApplicationForJob(jobId, candidateId).finally(() => {
      if (active) {
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [
    candidateId,
    initialApplication,
    jobId,
    loadApplicationForJob,
    primeApplicationsForJob,
  ]);

  if (!hydrated || loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-slate-600 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel}
          </Link>
          <Card>
            <CardContent className="flex items-center gap-3 p-5 text-sm font-medium text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
              Loading job-scoped application from the Phase 6 API.
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!application) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <PageHeader
            eyebrow="Candidate analysis"
            title="Candidate not found"
            description="This API-backed demo application was not found for the selected job context."
          />
          {storageWarning && (
            <Card>
              <CardContent className="p-5 text-sm font-medium text-amber-700">
                {storageWarning}
              </CardContent>
            </Card>
          )}
          <EmptyState
            icon={<SearchX className="h-8 w-8" aria-hidden="true" />}
            title="No API-backed application found"
            description="The application may have been deleted, belong to another job, or exist only as seed demo data."
            action={
              <Button href={backHref} variant="primary" size="sm">
                {backLabel}
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const handleStatusChange = async (status: CandidateStatus) => {
    const result = await updateApplicationStatus(
      application.jobId,
      application.applicationId,
      status
    );

    return {
      ok: result.ok,
      candidate: result.application?.candidate,
      error: result.error,
    };
  };

  return (
    <CandidateDetailWorkspace
      candidate={application.candidate}
      application={application}
      backHref={backHref}
      backLabel={backLabel}
      jobTitle={jobTitle}
      persistenceMode="persistent"
      onStatusChange={handleStatusChange}
    />
  );
}
