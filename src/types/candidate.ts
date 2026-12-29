import type { MatchAnalysis } from './match';

export type CandidateStatus = 'new' | 'reviewing' | 'shortlisted' | 'rejected' | 'interview' | 'hired';

export interface Candidate {
  id: string;
  jobId: string;
  applicationId?: string;
  name: string;
  email?: string;
  phone?: string;
  role: string;
  location: string;
  experienceYears: number;
  experienceSummary: string;
  education: string;
  certifications?: string[];
  skills: string[];
  status: CandidateStatus;
  matchScore: number;
  addedAt: string;
  addedAtLabel: string;
  lastActivity: string;
  resumeSummary: string;
  matchAnalysis: MatchAnalysis;
  source?: 'api-upload';
  sourceFileName?: string;
}
