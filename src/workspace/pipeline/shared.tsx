import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { m } from 'motion/react';
import { X } from 'lucide-react';
import type { ApplicationRecord, CandidateStatus } from '@/types';
import { EASE_OUT } from '../motion';

export const stages: Record<CandidateStatus, string> = {
  new: 'New',
  reviewing: 'Reviewing',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  hired: 'Hired',
  rejected: 'Rejected',
};

const stageStyles: Record<CandidateStatus, string> = {
  new: 'bg-[var(--info-bg)] text-[var(--info-fg)]',
  reviewing: 'bg-[var(--warn-bg)] text-[var(--warn-fg)]',
  shortlisted: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
  interview: 'bg-[var(--stage-interview-bg)] text-[var(--stage-interview-fg)]',
  hired: 'bg-[var(--success-bg)] text-[var(--success-fg)]',
  rejected: 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]',
};

const stageDots: Record<CandidateStatus, string> = {
  new: 'bg-[var(--info-dot)]',
  reviewing: 'bg-[var(--warn-dot)]',
  shortlisted: 'bg-[var(--accent)]',
  interview: 'bg-[var(--stage-interview-dot)]',
  hired: 'bg-[var(--success-dot)]',
  rejected: 'bg-[var(--neutral-dot)]',
};

export function scoreColor(score: number): string {
  if (score >= 80) return 'var(--accent)';
  if (score >= 60) return 'var(--score-good)';
  if (score >= 40) return 'var(--score-mid)';
  return 'var(--score-low)';
}

export function scoreLabel(score: number): string {
  if (score >= 80) return 'Strong match';
  if (score >= 60) return 'Good match';
  if (score >= 40) return 'Partial match';
  return 'Low match';
}

export function capitalize(value: string): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function Stage({ status }: { status: CandidateStatus }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[12px] font-medium leading-4 whitespace-nowrap ${stageStyles[status]}`}
    >
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${stageDots[status]}`} />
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

const avatarTones = [
  'bg-[var(--accent-soft)] text-[var(--accent-text)] ring-[var(--accent-border)]',
  'bg-[var(--info-bg)] text-[var(--info-fg)] ring-[var(--border)]',
  'bg-[var(--stage-interview-bg)] text-[var(--stage-interview-fg)] ring-[var(--border)]',
  'bg-[var(--success-bg)] text-[var(--success-fg)] ring-[var(--border)]',
  'bg-[var(--warn-bg)] text-[var(--warn-fg)] ring-[var(--border)]',
  'bg-[var(--neutral-bg)] text-[var(--neutral-fg)] ring-[var(--border)]',
];

function toneIndex(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(hash) % avatarTones.length;
}

export function Avatar({
  name,
  large = false,
  small = false,
}: {
  name: string;
  large?: boolean;
  small?: boolean;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
  const sizeClass = large
    ? 'size-13 text-[18px] tracking-[-0.02em]'
    : small
      ? 'size-8 text-[11px]'
      : 'size-9 text-[12.5px]';
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-inset ${sizeClass} ${avatarTones[toneIndex(name)]}`}
    >
      {initials || '?'}
    </span>
  );
}

export function Match({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = scoreColor(clamped);
  return (
    <span className="inline-flex items-center gap-2.5 text-[13.5px] font-semibold tabular-nums text-ink">
      <span
        className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-sunken ring-1 ring-inset ring-line-subtle @max-sm:hidden"
        aria-hidden="true"
      >
        <span
          className="block h-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            backgroundColor: color,
            transform: `scaleX(${clamped / 100})`,
          }}
        />
      </span>
      <span className="min-w-[3.1ch] text-right">{clamped}%</span>
    </span>
  );
}

const RING_TICKS = Array.from({ length: 24 }, (_, i) => i * 15);

/**
 * Precision-engineered animated match score ring with subtle radial calibration ticks.
 */
export function MatchRing({ score, size = 104 }: { score: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const color = scoreColor(clamped);
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
      >
        {/* Subtle calibration ticks */}
        {RING_TICKS.map((deg) => (
          <line
            key={deg}
            x1="50"
            y1="2.5"
            x2="50"
            y2={deg % 90 === 0 ? '6.5' : '5'}
            stroke="var(--border-strong)"
            strokeWidth={deg % 90 === 0 ? '1.3' : '0.9'}
            strokeLinecap="round"
            opacity={deg % 90 === 0 ? 0.7 : 0.4}
            transform={`rotate(${deg} 50 50)`}
          />
        ))}
        {/* Background track */}
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--surface-sunken)"
          strokeWidth="7.5"
        />
        {/* Animated value arc */}
        <m.circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke={color}
          strokeWidth="7.5"
          strokeLinecap={clamped > 0 ? 'round' : 'butt'}
          pathLength={100}
          strokeDasharray="100 100"
          initial={{ strokeDashoffset: 100 }}
          animate={{ strokeDashoffset: 100 - clamped }}
          transition={{ duration: 0.78, ease: EASE_OUT }}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="relative text-center leading-none">
        <span className="block text-[24px] font-semibold tracking-[-0.03em] tabular-nums text-ink">
          {clamped}
          <span className="text-[13px] font-medium text-ink-muted">%</span>
        </span>
      </div>
    </div>
  );
}

let cachedSupportsDisplayTransition: boolean | undefined;
function canTransitionDisplay() {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

export function supportsTopLayerExit() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

export async function closeDialogSmoothly(dialog: HTMLDialogElement, after?: () => void) {
  if (!dialog.open) {
    after?.();
    return;
  }
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
  after?.();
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
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const dismiss = () => {
    if (busy || !ref.current) return;
    void closeDialogSmoothly(ref.current, onClose);
  };

  return (
    <dialog
      ref={ref}
      aria-label={name}
      className={`sr-dialog m-auto max-h-[90dvh] w-[94vw] overflow-auto rounded-[var(--radius-xl)] border border-line bg-surface-elevated text-ink shadow-[var(--shadow-float)] ${wide ? 'max-w-5xl' : 'max-w-md'}`}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target === ref.current) dismiss();
      }}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line-subtle bg-surface-elevated/95 px-5 py-4 backdrop-blur-sm">
        <h2 className="section-title">{name}</h2>
        <button
          type="button"
          className="grid size-8 place-items-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink"
          disabled={busy}
          onClick={dismiss}
          aria-label="Close"
        >
          <X size={17} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
