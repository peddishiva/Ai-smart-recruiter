import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  CloudUpload,
  FileText,
  LoaderCircle,
  RotateCw,
  X,
} from 'lucide-react';
import type { ApplicationRecord, Job } from '@/types';
import { api } from '@/workspace/api';
import { EASE_OUT, SPRING_SNAPPY } from '@/workspace/motion';
import { detailUrl, formatSize, scoreColor } from './shared';

type Row = {
  id: number;
  name: string;
  size: number;
  file?: File;
  state: 'ready' | 'invalid' | 'sending' | 'failed' | 'saved';
  error?: string;
  result?: { href: string; name: string; score: number };
};

function prepare(file: File, id: number): Row {
  const base = { id, name: file.name, size: file.size };
  if (!/\.(pdf|docx?|txt)$/i.test(file.name)) {
    return { ...base, state: 'invalid', error: 'Choose a PDF, DOCX, DOC or TXT file.' };
  }
  if (!file.size) return { ...base, state: 'invalid', error: 'This file is empty.' };
  if (file.size > 10 * 1024 * 1024) return { ...base, state: 'invalid', error: 'File exceeds 10 MB.' };
  return { ...base, state: 'ready', file };
}

function DropStackIcon({ active, compact }: { active: boolean; compact: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`relative mx-auto ${compact ? 'mb-3 h-14 w-28' : 'mb-5 h-20 w-36'}`}
    >
      {/* Left back sheet */}
      <m.div
        animate={
          active
            ? { x: -30, y: 2, rotate: -19, scale: 1.04 }
            : { x: -20, y: 5, rotate: -13, scale: 0.96 }
        }
        transition={SPRING_SNAPPY}
        className={`absolute top-1 left-1/2 -translate-x-1/2 rounded-xl border border-accent-border bg-accent-soft/85 shadow-xs ${
          compact ? 'h-12 w-10' : 'h-16 w-[52px]'
        }`}
      />
      {/* Right back sheet */}
      <m.div
        animate={
          active
            ? { x: 30, y: 2, rotate: 19, scale: 1.04 }
            : { x: 20, y: 5, rotate: 13, scale: 0.96 }
        }
        transition={SPRING_SNAPPY}
        className={`absolute top-1 left-1/2 -translate-x-1/2 rounded-xl border border-line-strong/80 bg-surface shadow-xs ${
          compact ? 'h-12 w-10' : 'h-16 w-[52px]'
        }`}
      />
      {/* Center primary sheet */}
      <m.div
        animate={active ? { y: -6, scale: 1.06 } : { y: 0, scale: 1 }}
        transition={SPRING_SNAPPY}
        className={`absolute top-0 left-1/2 grid -translate-x-1/2 place-items-center overflow-hidden rounded-xl border bg-surface-elevated shadow-[inset_0_1px_0_var(--highlight),var(--shadow-hover)] ${
          compact ? 'h-13 w-11' : 'h-[72px] w-[58px]'
        } ${active ? 'border-accent text-accent' : 'border-line-strong text-accent-text'}`}
      >
        <CloudUpload size={compact ? 19 : 23} />
        {active && <div className="sr-scan-beam sr-scan-beam-active top-0" />}
      </m.div>
    </div>
  );
}

export function Upload({ job }: { job: Job }) {
  const router = useRouter();
  const chooser = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [magnet, setMagnet] = useState({ x: 0, y: 0 });
  const candidatesUrl = `/jobs/${job.id}/candidates`;
  const ready = rows.filter((row) => row.state === 'ready');
  const saved = rows.filter((row) => row.state === 'saved').length;
  const errors = rows.filter((row) => row.state === 'failed' || row.state === 'invalid').length;
  const finished = rows.length - ready.length - rows.filter((row) => row.state === 'sending').length;
  const allComplete = !running && rows.length > 0 && ready.length === 0 && saved > 0;

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (controller.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      controller.current?.abort();
    };
  }, []);

  function enqueue(files: FileList) {
    if (controller.current) return;
    const entries = Array.from(files, (file) => prepare(file, sequence.current++));
    setRows((previous) => [...previous, ...entries]);
  }

  function update(id: number, changes: Partial<Row>) {
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  }

  async function processFiles(batch: Row[]) {
    if (controller.current || !batch.length) return;
    const abort = new AbortController();
    controller.current = abort;
    setRunning(true);
    let cursor = 0;
    async function worker() {
      while (cursor < batch.length && !abort.signal.aborted) {
        const { id, file } = batch[cursor++];
        if (!file) continue;
        update(id, { state: 'sending', error: undefined });
        try {
          const record = await api<ApplicationRecord>(`/api/jobs/${job.id}/applications`, {
            method: 'POST',
            body: file,
            headers: {
              'X-Filename': encodeURIComponent(file.name),
              'Content-Type': 'application/octet-stream',
            },
            signal: abort.signal,
          });
          update(id, {
            state: 'saved',
            file: undefined,
            result: {
              href: detailUrl(record),
              name: record.candidate.name,
              score: record.candidate.matchScore,
            },
          });
        } catch (error) {
          if (abort.signal.aborted) return;
          update(id, {
            state: 'failed',
            error: error instanceof Error ? error.message : 'Upload failed. Please retry.',
          });
        }
      }
    }

    await Promise.all([worker(), worker()]);
    controller.current = null;
    if (!abort.signal.aborted) {
      setRunning(false);
      router.refresh();
    }
  }

  if (job.status !== 'open') {
    return (
      <section className="panel p-6 sm:p-8">
        <h2 className="section-title">Uploads are paused</h2>
        <p className="muted mt-1.5 mb-5">Set this job to open before adding résumés.</p>
        <Link href={`/jobs/${job.id}/edit`} className="btn">
          Edit job
        </Link>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="panel p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="section-title">Upload résumés</h2>
            <p className="muted mt-1">
              Add one or more files to rank candidates for <span className="font-medium text-ink">{job.title}</span>.
            </p>
          </div>
          <div className="hidden items-center gap-1.5 sm:flex">
            {['PDF', 'DOCX', 'DOC', 'TXT'].map((ext) => (
              <span key={ext} className="chip text-[11px] font-medium">
                {ext}
              </span>
            ))}
          </div>
        </div>
        <input
          ref={chooser}
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.txt"
          hidden
          aria-label="Choose résumé files"
          disabled={running}
          onChange={(event) => {
            if (event.target.files) enqueue(event.target.files);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          className={`group relative mt-5 flex w-full flex-col items-center overflow-hidden rounded-[var(--radius-lg)] border border-dashed px-4 text-center transition-[border-color,background-color,box-shadow] duration-200 disabled:opacity-60 ${
            rows.length ? 'py-7' : 'py-14'
          } ${
            dragging
              ? 'border-accent bg-accent-soft/80 shadow-[inset_0_0_0_1px_var(--accent),0_12px_32px_-12px_var(--accent-soft-strong)]'
              : 'border-line-strong bg-surface-subtle enabled:hover:border-accent enabled:hover:bg-accent-soft/45'
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!running) {
              setDragging(true);
              const rect = event.currentTarget.getBoundingClientRect();
              const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 10;
              const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 8;
              setMagnet({ x: Math.max(-5, Math.min(5, dx)), y: Math.max(-4, Math.min(4, dy)) });
            }
          }}
          onDragLeave={() => {
            setDragging(false);
            setMagnet({ x: 0, y: 0 });
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            setMagnet({ x: 0, y: 0 });
            enqueue(event.dataTransfer.files);
          }}
          disabled={running}
          onClick={() => chooser.current?.click()}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300"
            style={{
              backgroundImage:
                'radial-gradient(ellipse at 50% 35%, var(--accent-soft) 0%, transparent 65%)',
              opacity: dragging ? 0.95 : 0.35,
            }}
          />
          <m.span
            animate={{ x: magnet.x, y: magnet.y }}
            transition={SPRING_SNAPPY}
            className="pointer-events-none relative flex flex-col items-center"
          >
            <DropStackIcon active={dragging} compact={rows.length > 0} />
            <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-ink">
              {dragging ? (
                'Drop files to add to queue'
              ) : (
                <>
                  Drag files here or{' '}
                  <span className="text-accent-text underline underline-offset-3">browse files</span>
                </>
              )}
            </span>
            <span className="mt-1.5 text-[12.5px] text-ink-muted">
              PDF, DOCX, DOC or TXT · Up to 10 MB each
            </span>
            <span className="mt-1 text-[12px] text-ink-subtle">
              English PDF scans up to 3 pages use local OCR.
            </span>
          </m.span>
        </button>
        <p className="mt-4 text-[12px] leading-relaxed text-ink-subtle">
          Use documents with selectable text. Scanned images need text recognition first. Each
          résumé is checked for duplicates within this job.
        </p>
      </section>

      <AnimatePresence>
        {rows.length > 0 && (
          <m.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
            className="panel overflow-hidden"
          >
            <div className="page-heading p-5 sm:px-6">
              <div aria-live="polite">
                <h2 className="section-title">
                  {running
                    ? `Processed ${finished} of ${rows.length}`
                    : `${rows.length} file${rows.length === 1 ? '' : 's'}`}
                </h2>
                <p className="muted mt-1 text-[13px] tabular-nums">
                  {running
                    ? 'Stay on this page until the batch finishes.'
                    : `${ready.length} ready · ${saved} saved · ${errors} failed`}
                </p>
              </div>
              {!running && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn" onClick={() => setRows([])}>
                    Clear list
                  </button>
                  {ready.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => processFiles(ready)}
                    >
                      <CloudUpload size={15} />
                      Upload {ready.length} {ready.length === 1 ? 'résumé' : 'résumés'}
                    </button>
                  ) : (
                    saved > 0 && (
                      <Link href={candidatesUrl} className="btn btn-primary">
                        Review candidates <ArrowRight size={15} />
                      </Link>
                    )
                  )}
                </div>
              )}
            </div>

            {running && (
              <div
                className="relative h-1 overflow-hidden bg-surface-sunken"
                role="progressbar"
                aria-label="Files processed"
                aria-valuemin={0}
                aria-valuemax={rows.length}
                aria-valuenow={finished}
              >
                <div
                  className="h-full bg-accent transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${(finished / rows.length) * 100}%` }}
                />
                <div className="sr-upload-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
              </div>
            )}

            <ul className="divide-y divide-line-subtle border-t border-line-subtle">
              <AnimatePresence initial={false}>
                {rows.map((row) => (
                  <m.li
                    key={row.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                    className={`relative flex flex-wrap items-center gap-3 overflow-hidden px-5 py-3.5 sm:px-6 ${
                      row.state === 'sending' ? 'bg-accent-soft/45' : ''
                    }`}
                  >
                    {row.state === 'sending' && (
                      <div aria-hidden="true" className="sr-scan-beam sr-scan-beam-active top-0" />
                    )}
                    <div className="flex min-w-0 flex-[1_1_220px] items-center gap-3">
                      <span
                        className={`grid size-9 shrink-0 place-items-center rounded-lg border ${
                          row.state === 'saved'
                            ? 'border-accent-border bg-accent-soft text-accent-text'
                            : row.error
                              ? 'border-danger-border bg-danger-bg text-danger-fg'
                              : row.state === 'sending'
                                ? 'border-accent-border bg-surface text-accent'
                                : 'border-line-subtle bg-surface-subtle text-ink-muted'
                        }`}
                      >
                        <FileText size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-ink" title={row.name}>
                          {row.name}
                        </p>
                        <p className="mt-0.5 text-[12px] tabular-nums text-ink-muted">
                          {formatSize(row.size)}
                        </p>
                      </div>
                    </div>

                    {row.state === 'ready' && (
                      <span className="rounded-full bg-surface-sunken px-2.5 py-0.5 text-[12px] font-medium text-ink-muted">
                        {running ? 'Queued' : 'Ready'}
                      </span>
                    )}
                    {row.state === 'sending' && (
                      <span className="inline-flex items-center gap-2 rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-medium text-accent-text ring-1 ring-accent-border">
                        <LoaderCircle className="motion-safe:animate-spin" size={13.5} />
                        Processing
                      </span>
                    )}
                    {row.error && (
                      <div className="flex max-w-lg items-center gap-1.5 text-[12.5px] text-danger-fg">
                        <CircleAlert size={15} className="shrink-0" />
                        <span className="[overflow-wrap:anywhere]">{row.error}</span>
                      </div>
                    )}
                    {row.result && (
                      <div className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-accent-text">
                        <CheckCircle2 size={15.5} className="shrink-0" />
                        {running ? (
                          'Saved'
                        ) : (
                          <Link
                            href={row.result.href}
                            className="inline-flex min-w-0 items-center gap-1.5 truncate hover:underline"
                          >
                            <span className="truncate">{row.result.name}</span>
                            <span
                              aria-hidden="true"
                              className="size-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: scoreColor(row.result.score) }}
                            />
                            <span className="shrink-0 tabular-nums">{row.result.score}% match</span>
                          </Link>
                        )}
                      </div>
                    )}

                    {!running && (
                      <div className="flex items-center gap-1.5">
                        {row.state === 'failed' && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => processFiles([row])}
                            aria-label={`Retry ${row.name}`}
                          >
                            <RotateCw size={13} />
                            Retry
                          </button>
                        )}
                        <button
                          type="button"
                          className="grid size-8 place-items-center rounded-lg text-ink-subtle hover:bg-surface-hover hover:text-ink"
                          onClick={() =>
                            setRows((previous) => previous.filter((item) => item.id !== row.id))
                          }
                          aria-label={`Remove ${row.name} from list`}
                        >
                          <X size={15} />
                        </button>
                      </div>
                    )}
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>

            {allComplete && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-accent-border/70 bg-accent-soft/55 px-5 py-3.5 sm:px-6">
                <p className="text-[13px] font-medium text-accent-text">
                  Batch complete. Open Candidates to compare ranked matches and inspect evidence.
                </p>
                <Link
                  href={candidatesUrl}
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-text hover:underline"
                >
                  Open ranked list <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </m.section>
        )}
      </AnimatePresence>
    </div>
  );
}
