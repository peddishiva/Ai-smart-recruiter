import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { ApplicationRecord, CandidateStatus } from '@/types';

export const stages: Record<CandidateStatus, string> = {
  new: 'New',
  reviewing: 'Reviewing',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  hired: 'Hired',
  rejected: 'Rejected',
};

const stageColors: Record<CandidateStatus, string> = {
  new: 'bg-sky-50 text-sky-800',
  reviewing: 'bg-amber-50 text-amber-800',
  shortlisted: 'bg-teal-50 text-teal-800',
  interview: 'bg-violet-50 text-violet-800',
  hired: 'bg-emerald-100 text-emerald-900',
  rejected: 'bg-slate-100 text-slate-600',
};

export function Stage({ status }: { status: CandidateStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${stageColors[status]}`}
    >
      <span className="size-1.5 rounded-full bg-current opacity-75" />
      {stages[status]}
    </span>
  );
}

export function detailUrl({ jobId, applicationId }: ApplicationRecord) {
  return `/jobs/${jobId}/candidates/${applicationId}`;
}

export function formatSize(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

export function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('');
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-teal-50 font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/10 ${large ? 'size-14 text-xl' : 'size-10 text-sm'}`}
    >
      {initials.toUpperCase()}
    </span>
  );
}

export function Match({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-sm font-semibold tabular-nums">
      <span
        className="h-1.5 w-12 overflow-hidden rounded-full bg-slate-100 @max-sm:hidden"
        aria-hidden="true"
      >
        <span className="block h-full rounded-full bg-teal-600" style={{ width: `${score}%` }} />
      </span>
      {score}%
    </span>
  );
}

export function Dialog({
  name,
  onClose,
  children,
  wide = false,
  busy = false,
}: {
  name: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={name}
      className={`m-auto max-h-[90dvh] w-[94vw] overflow-auto rounded-2xl bg-white text-slate-900 shadow-xl backdrop:bg-slate-950/45 ${wide ? 'max-w-5xl' : 'max-w-md'}`}
      onCancel={(event) => {
        if (busy) event.preventDefault();
        else onClose();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
        <h2 className="section-title">{name}</h2>
        <button
          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
          disabled={busy}
          onClick={onClose}
          aria-label="Close"
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
