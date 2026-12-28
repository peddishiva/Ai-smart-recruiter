'use client';

import { useMemo } from 'react';
import { Upload } from 'lucide-react';
import { Badge, Button, Card, CardContent, PageHeader } from '@/components/ui';
import type { Candidate, DemoApplicationRecord, Job } from '@/types';
import CandidateListClient from './CandidateListClient';
import JobWorkspaceNav from '@/features/jobs/components/JobWorkspaceNav';
import {
  useDemoApplications,
  useDemoApplicationsForJob,
} from '@/features/uploads/components/DemoApplicationProvider';

interface CandidatesWorkspaceProps {
  candidates: Candidate[];
  job: Job;
  candidateBaseHref?: string;
  uploadHref?: string;
  legacy?: boolean;
  initialApplications?: DemoApplicationRecord[];
}

export default function CandidatesWorkspace({
  candidates,
  job,
  candidateBaseHref = '/candidates',
  uploadHref = '/upload-resumes',
  legacy = false,
  initialApplications = [],
}: CandidatesWorkspaceProps) {
  const {
    isJobHydrated,
    isLoadingApplicationsForJob,
    storageWarning,
  } = useDemoApplications();
  const persistedApplications = useDemoApplicationsForJob(job.id, initialApplications);
  const applicationsHydrated = isJobHydrated(job.id);
  const applicationsLoading = isLoadingApplicationsForJob(job.id);
  const visibleCandidates = useMemo(
    () => {
      const nextCandidates = new Map<string, Candidate>();

      persistedApplications.forEach((application) => {
        nextCandidates.set(
          application.candidate.applicationId ?? application.candidate.id,
          application.candidate
        );
      });

      candidates.forEach((candidate) => {
        const key = candidate.applicationId ?? candidate.id;

        if (!nextCandidates.has(key)) {
          nextCandidates.set(key, candidate);
        }
      });

      return Array.from(nextCandidates.values());
    },
    [candidates, persistedApplications]
  );
  const totalCandidates = visibleCandidates.length;
  const needsReview = visibleCandidates.filter((candidate) =>
    ['new', 'reviewing'].includes(candidate.status)
  ).length;
  const strongMatches = visibleCandidates.filter((candidate) => candidate.matchScore >= 90).length;
  const averageScore =
    totalCandidates === 0
      ? 0
      : Math.round(
          visibleCandidates.reduce((sum, candidate) => sum + candidate.matchScore, 0) /
            totalCandidates
        );

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Candidate workflow"
          title="Candidates"
          description={`Review independent demo applications for ${job.title}. Candidate records are job-scoped and are not global profiles.`}
          actions={
            <Button
              href={uploadHref}
              variant="secondary"
              icon={<Upload className="h-4 w-4" aria-hidden="true" />}
            >
              Upload resumes
            </Button>
          }
        />

        {!legacy && <JobWorkspaceNav job={job} current="candidates" />}

        <Card>
          <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
            <div>
              <p className="text-sm font-semibold text-slate-500">Demo applications</p>
              <p className="mt-1 text-2xl font-bold text-slate-950">{totalCandidates}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500">Needs attention</p>
              <p className="mt-1 text-2xl font-bold text-slate-950">{needsReview}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-500">Average match</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="text-2xl font-bold text-slate-950">{averageScore}%</p>
                <Badge variant="demo">{strongMatches} strong</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">Active job</Badge>
              <span className="text-sm font-semibold text-slate-950">{job.title}</span>
              <Badge variant="demo">Demo data</Badge>
              {persistedApplications.length > 0 && (
                <Badge variant="success">
                  {persistedApplications.length} API application
                  {persistedApplications.length === 1 ? '' : 's'}
                </Badge>
              )}
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Each row is an application for this job. If the same person applies to another job in
              a future phase, that would be a separate application record. Uploaded demo
              applications are saved through the Phase 6 API when available. Browser local storage
              is used only as an explicit development fallback.
            </p>
            {(!applicationsHydrated || applicationsLoading) && (
              <p className="mt-2 text-sm font-medium text-slate-500">
                Loading job-scoped applications from the Phase 6 API.
              </p>
            )}
            {storageWarning && (
              <p className="mt-2 text-sm font-medium text-amber-700">{storageWarning}</p>
            )}
          </CardContent>
        </Card>

        <CandidateListClient candidates={visibleCandidates} candidateBaseHref={candidateBaseHref} />
      </div>
    </div>
  );
}
