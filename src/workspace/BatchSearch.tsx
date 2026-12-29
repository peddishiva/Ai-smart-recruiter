'use client';
import Link from 'next/link';
import { useState, useRef, useEffect, type FormEvent } from 'react';
import { ArrowUpRight, ChevronDown, LoaderCircle, Sparkles } from 'lucide-react';
import type { Job, ApplicationRecord } from '@/types';
import { api } from './api';
import { detailUrl } from './pipeline/shared';

type Passage = { id: string; quote: string; cosine: number };

export function BatchSearch({ applications, job }: { applications: ApplicationRecord[]; job: Job }) {
  const [query, update] = useState('');
  const [results, setResults] = useState<Passage[]>([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const apps = new Map(applications.map((a) => [a.applicationId, a]));

  async function search(e: FormEvent) {
    e.preventDefault();
    if (busy || !query.trim()) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setCount(0);
    setResults([]);
    try {
      for (let i = 0; i < applications.length && !controller.signal.aborted; i += 4) {
        const ids = applications.slice(i, i + 4).map((a) => a.applicationId);
        const next = await api<Passage[]>('/api/jobs/' + job.id + '/applications/search', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({ query, ids }),
        });
        setResults((prev) => [...prev, ...next].sort((a, b) => b.cosine - a.cosine).slice(0, 5));
        setCount(i + ids.length);
      }
    } catch (error) {
      if (!controller.signal.aborted) setError((error as Error).message);
    } finally {
      setBusy(false);
      active.current = null;
    }
  }

  return (
    <details className="group border-t border-accent-border/60 bg-accent-soft/45">
      <summary className="sr-summary flex items-center gap-2.5 px-4 py-3 text-[13.5px] font-semibold text-accent-text hover:bg-accent-soft/75 sm:px-5">
        <Sparkles size={15} className="shrink-0" />
        Find related experience with AI
        <span className="hidden rounded-full bg-surface/80 px-2 py-0.5 text-[11px] font-medium text-ink-muted ring-1 ring-inset ring-accent-border sm:inline">
          Local search
        </span>
        <ChevronDown
          className="ml-auto shrink-0 transition-transform duration-200 group-open:rotate-180"
          size={15}
        />
      </summary>
      <div className="px-4 pb-5 pt-1 sm:px-5">
        <p className="text-[12.5px] text-ink-muted">
          Describe a responsibility to find the five closest passages across the filtered résumés.
          Job scores stay unchanged.
        </p>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={search}>
          <input
            required
            maxLength={300}
            aria-label="Describe experience"
            className="field min-w-44 flex-1 bg-surface"
            placeholder="e.g. Scaling a payments platform"
            disabled={busy}
            value={query}
            onChange={(e) => {
              update(e.target.value);
              setResults([]);
              setCount(0);
              setError('');
            }}
          />
          <button type="submit" className="btn btn-primary" disabled={!query.trim() || busy}>
            {busy && <LoaderCircle size={14} className="motion-safe:animate-spin" />}
            Search résumés
          </button>
          {busy && (
            <button type="button" className="btn" onClick={() => active.current?.abort()}>
              Stop
            </button>
          )}
        </form>
        {(busy || count > 0) && (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[12px] tabular-nums text-ink-muted">
              <p role="status">
                {count} of {applications.length} searched
                {!busy && count > 0 && !results.length ? ' · No close passages found.' : ''}
              </p>
            </div>
            {busy && (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface">
                <div
                  className="h-full bg-accent transition-[width] duration-300"
                  style={{ width: `${(count / Math.max(1, applications.length)) * 100}%` }}
                />
              </div>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-danger-fg">
            {error}
          </p>
        )}
        <div className="mt-3 grid gap-2.5">
          {results.map((result) => {
            const application = apps.get(result.id);
            return (
              application && (
                <Link
                  key={result.id}
                  href={detailUrl(application)}
                  className="group/item block rounded-xl border border-accent-border bg-surface p-4 shadow-xs transition-all hover:border-accent hover:shadow-[var(--shadow-hover)]"
                >
                  <span className="flex items-center justify-between gap-2 text-[13.5px] font-semibold text-accent-text">
                    <span className="truncate">{application.candidate.name}</span>
                    <ArrowUpRight
                      size={14}
                      className="shrink-0 transition-transform duration-150 group-hover/item:translate-x-0.5 group-hover/item:-translate-y-0.5"
                    />
                  </span>
                  <blockquote className="mt-1.5 text-[13.5px] leading-relaxed break-words text-ink-secondary">
                    {result.quote}
                  </blockquote>
                </Link>
              )
            );
          })}
        </div>
      </div>
    </details>
  );
}
