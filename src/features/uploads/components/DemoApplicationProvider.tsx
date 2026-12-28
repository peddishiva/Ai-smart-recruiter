'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  applicationRepository,
  type ApplicationMutationResult,
  type ApplicationReadResult,
} from '@/features/applications/repository/applicationRepository';
import type { CandidateStatus, DemoApplicationRecord } from '@/types';

interface DemoApplicationContextValue {
  hydrated: boolean;
  storageWarning?: string;
  loadingJobIds: string[];
  isUsingLocalFallback: boolean;
  addApplication(application: DemoApplicationRecord): Promise<ApplicationMutationResult>;
  updateApplicationStatus(
    jobId: string,
    applicationId: string,
    status: CandidateStatus
  ): Promise<ApplicationMutationResult>;
  getApplicationsForJob(jobId: string): DemoApplicationRecord[];
  getApplicationForJob(
    jobId: string,
    applicationIdOrCandidateId: string
  ): DemoApplicationRecord | undefined;
  loadApplicationsForJob(jobId: string): Promise<ApplicationReadResult>;
  loadApplicationForJob(
    jobId: string,
    applicationIdOrCandidateId: string
  ): Promise<DemoApplicationRecord | undefined>;
  primeApplicationsForJob(jobId: string, applications: DemoApplicationRecord[]): void;
  isLoadingApplicationsForJob(jobId: string): boolean;
  isJobHydrated(jobId: string): boolean;
}

const DemoApplicationContext = createContext<DemoApplicationContextValue | undefined>(
  undefined
);

export function DemoApplicationProvider({ children }: { children: ReactNode }) {
  const [applicationsByJob, setApplicationsByJob] = useState<
    Record<string, DemoApplicationRecord[]>
  >({});
  const [hydratedJobs, setHydratedJobs] = useState<Record<string, boolean>>({});
  const [storageWarning, setStorageWarning] = useState<string | undefined>();
  const [loadingJobIds, setLoadingJobIds] = useState<string[]>([]);
  const [isUsingLocalFallback, setIsUsingLocalFallback] = useState(false);
  const applicationsByJobRef = useRef(applicationsByJob);
  const loadingJobIdsRef = useRef(new Set<string>());

  useEffect(() => {
    applicationsByJobRef.current = applicationsByJob;
  }, [applicationsByJob]);

  const setLoading = useCallback((jobId: string, loading: boolean) => {
    if (loading) {
      loadingJobIdsRef.current.add(jobId);
    } else {
      loadingJobIdsRef.current.delete(jobId);
    }

    setLoadingJobIds(Array.from(loadingJobIdsRef.current));
  }, []);

  const applyReadResult = useCallback((jobId: string, result: ApplicationReadResult) => {
    setApplicationsByJob((current) => ({
      ...current,
      [jobId]: result.applications,
    }));
    setHydratedJobs((current) => ({
      ...current,
      [jobId]: true,
    }));

    if (result.warning) {
      setStorageWarning(result.warning);
      setIsUsingLocalFallback(result.warning.toLowerCase().includes('browser-local'));
    }
  }, []);

  const loadApplicationsForJob = useCallback(
    async (jobId: string) => {
      if (!jobId) {
        return { applications: [] };
      }

      if (loadingJobIdsRef.current.has(jobId)) {
        return {
          applications: applicationsByJobRef.current[jobId] ?? [],
        };
      }

      setLoading(jobId, true);

      try {
        const result = await applicationRepository.listByJob(jobId);
        applyReadResult(jobId, result);
        return result;
      } finally {
        setLoading(jobId, false);
      }
    },
    [applyReadResult, setLoading]
  );

  const primeApplicationsForJob = useCallback(
    (jobId: string, applications: DemoApplicationRecord[]) => {
      if (!jobId || applications.length === 0) {
        return;
      }

      setApplicationsByJob((current) => {
        const existingApplications = current[jobId] ?? [];
        const nextApplications = [...applications];

        existingApplications.forEach((existingApplication) => {
          const alreadyPrimed = nextApplications.some(
            (application) =>
              application.applicationId === existingApplication.applicationId ||
              application.candidate.id === existingApplication.candidate.id
          );

          if (!alreadyPrimed) {
            nextApplications.push(existingApplication);
          }
        });

        return {
          ...current,
          [jobId]: nextApplications,
        };
      });
      setHydratedJobs((current) => ({
        ...current,
        [jobId]: true,
      }));
    },
    []
  );

  const loadApplicationForJob = useCallback(
    async (jobId: string, applicationIdOrCandidateId: string) => {
      if (!jobId || !applicationIdOrCandidateId) {
        return undefined;
      }

      const existingApplication = applicationsByJobRef.current[jobId]?.find(
        (application) =>
          application.applicationId === applicationIdOrCandidateId ||
          application.candidate.id === applicationIdOrCandidateId
      );

      if (existingApplication) {
        return existingApplication;
      }

      setLoading(jobId, true);

      try {
        const application = await applicationRepository.getByIdForJob(
          jobId,
          applicationIdOrCandidateId
        );

        if (application) {
          primeApplicationsForJob(jobId, [application]);
        } else {
          setHydratedJobs((current) => ({
            ...current,
            [jobId]: true,
          }));
        }

        return application;
      } finally {
        setLoading(jobId, false);
      }
    },
    [primeApplicationsForJob, setLoading]
  );

  const addApplication = useCallback(
    async (application: DemoApplicationRecord) => {
      const result = await applicationRepository.create(application);

      setApplicationsByJob((current) => ({
        ...current,
        [application.jobId]: result.applications,
      }));
      setHydratedJobs((current) => ({
        ...current,
        [application.jobId]: true,
      }));

      if (result.warning) {
        setStorageWarning(result.warning);
        setIsUsingLocalFallback(result.warning.toLowerCase().includes('browser-local'));
      }

      return result;
    },
    []
  );

  const updateApplicationStatus = useCallback(
    async (jobId: string, applicationId: string, status: CandidateStatus) => {
      const result = await applicationRepository.updateStatus(jobId, applicationId, status);

      setApplicationsByJob((current) => ({
        ...current,
        [jobId]: result.applications,
      }));
      setHydratedJobs((current) => ({
        ...current,
        [jobId]: true,
      }));

      if (result.warning) {
        setStorageWarning(result.warning);
        setIsUsingLocalFallback(result.warning.toLowerCase().includes('browser-local'));
      }

      return result;
    },
    []
  );

  const getApplicationsForJob = useCallback(
    (jobId: string) => applicationsByJob[jobId] ?? [],
    [applicationsByJob]
  );

  const getApplicationForJob = useCallback(
    (jobId: string, applicationIdOrCandidateId: string) => {
      return getApplicationsForJob(jobId).find(
        (application) =>
          application.applicationId === applicationIdOrCandidateId ||
          application.candidate.id === applicationIdOrCandidateId
      );
    },
    [getApplicationsForJob]
  );

  const isJobHydrated = useCallback(
    (jobId: string) => Boolean(hydratedJobs[jobId]),
    [hydratedJobs]
  );
  const isLoadingApplicationsForJob = useCallback(
    (jobId: string) => loadingJobIds.includes(jobId),
    [loadingJobIds]
  );

  const value = useMemo<DemoApplicationContextValue>(
    () => ({
      hydrated: Object.values(hydratedJobs).some(Boolean),
      storageWarning,
      loadingJobIds,
      isUsingLocalFallback,
      addApplication,
      updateApplicationStatus,
      getApplicationsForJob,
      getApplicationForJob,
      loadApplicationsForJob,
      loadApplicationForJob,
      primeApplicationsForJob,
      isLoadingApplicationsForJob,
      isJobHydrated,
    }),
    [
      hydratedJobs,
      storageWarning,
      loadingJobIds,
      isUsingLocalFallback,
      addApplication,
      updateApplicationStatus,
      getApplicationsForJob,
      getApplicationForJob,
      loadApplicationsForJob,
      loadApplicationForJob,
      primeApplicationsForJob,
      isLoadingApplicationsForJob,
      isJobHydrated,
    ]
  );

  return (
    <DemoApplicationContext.Provider value={value}>
      {children}
    </DemoApplicationContext.Provider>
  );
}

export function useDemoApplications() {
  const context = useContext(DemoApplicationContext);

  if (!context) {
    throw new Error('useDemoApplications must be used inside DemoApplicationProvider.');
  }

  return context;
}

export function useDemoApplicationsForJob(
  jobId: string,
  initialApplications: DemoApplicationRecord[] = []
) {
  const {
    getApplicationsForJob,
    isJobHydrated,
    loadApplicationsForJob,
    primeApplicationsForJob,
  } =
    useDemoApplications();

  useEffect(() => {
    if (initialApplications.length > 0) {
      primeApplicationsForJob(jobId, initialApplications);
    }
  }, [initialApplications, jobId, primeApplicationsForJob]);

  useEffect(() => {
    void loadApplicationsForJob(jobId);
  }, [jobId, loadApplicationsForJob]);

  const applications = getApplicationsForJob(jobId);

  if (!isJobHydrated(jobId) && applications.length === 0) {
    return initialApplications;
  }

  return applications;
}
