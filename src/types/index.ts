import type { Candidate } from './candidate';
export * from './candidate';
export * from './job';
export * from './match';

export type UploadFileType = 'pdf' | 'doc' | 'docx' | 'txt';

export interface Interview {
  startsAt: string;
  durationMinutes: number;
  location: string;
  notes: string;
}

export interface ApplicationRecord {
  applicationId: string;
  jobId: string;
  resumeFileName: string;
  resumeFileSize: number;
  resumeFileType: UploadFileType;
  candidate: Candidate;
  createdAt: string;
  updatedAt: string;
  notes: { id: string; text: string; createdAt: string }[];
  interview?: Interview;
  resumeText?: string;
  ocr?: boolean;
  history: { at: string; description: string }[];
}

export type User = { id: string; name: string; email: string };
