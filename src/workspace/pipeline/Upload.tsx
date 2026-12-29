import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { detailUrl, formatSize } from './shared';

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

export function Upload({ job }: { job: Job }) {
  const router = useRouter();
  const chooser = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const candidatesUrl = `/jobs/${job.id}/candidates`;
  const ready = rows.filter((row) => row.state === 'ready');
  const saved = rows.filter((row) => row.state === 'saved').length;
  const errors = rows.filter((row) => row.state === 'failed' || row.state === 'invalid').length;
  const finished = rows.length - ready.length - rows.filter((row) => row.state === 'sending').length;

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
      <section className="panel p-6">
        <h2 className="section-title">Uploads are paused</h2>
        <p className="muted mt-1 mb-4">Set this job to open before adding résumés.</p>
        <Link href={`/jobs/${job.id}/edit`} className="btn">
          Edit job
        </Link>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="panel p-5 sm:p-6">
        <h2 className="section-title">Upload résumés</h2>
        <p className="muted mt-1">Add one or more files to rank candidates for {job.title}.</p>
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
          className={`mt-5 flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 text-center transition-colors disabled:opacity-60 ${rows.length ? 'py-6' : 'py-11'} ${dragging ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-slate-50/70 enabled:hover:border-teal-600 enabled:hover:bg-teal-50/50'}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(!running);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            enqueue(event.dataTransfer.files);
          }}
          disabled={running}
          onClick={() => chooser.current?.click()}
        >
          <span className="pointer-events-none flex flex-col items-center">
            <span className="mb-3 rounded-xl border border-slate-200 bg-white p-3 text-teal-700 shadow-sm">
              <CloudUpload size={24} />
            </span>
            <span className="text-sm font-semibold">
              {dragging ? (
                'Drop files here'
              ) : (
                <>
                  Drag files here or{' '}
                  <span className="text-teal-700 underline underline-offset-2">browse files</span>
                </>
              )}
            </span>
            <span className="mt-1 text-xs text-slate-500">PDF, DOCX, DOC or TXT · Up to 10 MB each</span>
            <span className="mt-1 text-xs text-slate-500">
              English PDF scans up to 3 pages use local OCR.
            </span>
          </span>
        </button>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          Use documents with selectable text. Scanned images need text recognition first. Each résumé is
          checked for duplicates within this job.
        </p>
      </section>

      {rows.length > 0 && (
        <section className="panel overflow-hidden">
          <div className="page-heading p-5">
            <div aria-live="polite">
              <h2 className="section-title">
                {running
                  ? `Processed ${finished} of ${rows.length}`
                  : `${rows.length} file${rows.length === 1 ? '' : 's'}`}
              </h2>
              <p className="muted mt-1">
                {running
                  ? 'Stay on this page until the batch finishes.'
                  : `${ready.length} ready · ${saved} saved · ${errors} failed`}
              </p>
            </div>
            {!running && (
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={() => setRows([])}>
                  Clear list
                </button>
                {ready.length > 0 ? (
                  <button className="btn btn-primary" onClick={() => processFiles(ready)}>
                    <CloudUpload size={16} />
                    Upload {ready.length} {ready.length === 1 ? 'résumé' : 'résumés'}
                  </button>
                ) : (
                  saved > 0 && (
                    <Link href={candidatesUrl} className="btn btn-primary">
                      Review candidates <ArrowRight size={16} />
                    </Link>
                  )
                )}
              </div>
            )}
          </div>
          {running && (
            <div
              className="h-1 bg-slate-100"
              role="progressbar"
              aria-label="Files processed"
              aria-valuemin={0}
              aria-valuemax={rows.length}
              aria-valuenow={finished}
            >
              <div
                className="h-full bg-teal-600 transition-all"
                style={{ width: `${(finished / rows.length) * 100}%` }}
              />
            </div>
          )}
          <ul className="divide-y divide-slate-100 border-t border-slate-200">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="flex min-w-0 flex-[1_1_210px] items-center gap-3">
                  <FileText className="shrink-0 text-slate-400" size={20} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium" title={row.name}>
                      {row.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatSize(row.size)}</p>
                  </div>
                </div>
                {row.state === 'ready' && (
                  <span className="text-sm text-slate-500">{running ? 'Queued' : 'Ready'}</span>
                )}
                {row.state === 'sending' && (
                  <span className="inline-flex items-center gap-2 text-sm text-teal-700">
                    <LoaderCircle className="motion-safe:animate-spin" size={16} />
                    Processing
                  </span>
                )}
                {row.error && (
                  <div className="flex max-w-lg items-center gap-2 text-sm text-red-700">
                    <CircleAlert size={16} className="shrink-0" />
                    <span className="[overflow-wrap:anywhere]">{row.error}</span>
                  </div>
                )}
                {row.result && (
                  <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-teal-800">
                    <CheckCircle2 size={16} className="shrink-0" />
                    {running ? (
                      'Saved'
                    ) : (
                      <Link href={row.result.href} className="truncate hover:underline">
                        {row.result.name} · {row.result.score}% match
                      </Link>
                    )}
                  </div>
                )}
                {!running && (
                  <div className="flex items-center gap-2">
                    {row.state === 'failed' && (
                      <button
                        className="btn btn-sm"
                        onClick={() => processFiles([row])}
                        aria-label={`Retry ${row.name}`}
                      >
                        <RotateCw size={14} />
                        Retry
                      </button>
                    )}
                    <button
                      className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
                      onClick={() =>
                        setRows((previous) => previous.filter((item) => item.id !== row.id))
                      }
                      aria-label={`Remove ${row.name} from list`}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
