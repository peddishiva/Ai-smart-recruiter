'use client';
import Link from 'next/link';
import { useState, useRef, useEffect, type FormEvent } from 'react';
import { ArrowUpRight, ChevronDown, Sparkles } from 'lucide-react';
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
    <details className="group border-t border-slate-100 bg-teal-50/50">
      <summary className="flex items-center gap-2 px-4 py-3 font-semibold text-teal-800 sm:px-5">
        <Sparkles size={16} />
        Find related experience with AI
        <ChevronDown className="ml-auto group-open:rotate-180" size={16} />
      </summary>
      <div className="px-4 pb-5 sm:px-5">
        <p className="text-[13px] text-slate-600">
          Describe a responsibility to find the five closest passages across the filtered résumés. Job
          scores stay unchanged.
        </p>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={search}>
          <input
            required
            maxLength={300}
            aria-label="Describe experience"
            className="field min-w-40 flex-1"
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
            Search résumés
          </button>
          {busy && (
            <button type="button" className="btn" onClick={() => active.current?.abort()}>
              Stop
            </button>
          )}
        </form>
        <p role="status" className="mt-2 text-xs text-slate-600">
          {busy || count > 0 ? count + ' of ' + applications.length + ' searched' : ''}
          {!busy && count > 0 && !results.length ? ' · No close passages found.' : ''}
        </p>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {results.map((result) => {
          const application = apps.get(result.id);
          return (
            application && (
              <Link
                key={result.id}
                href={detailUrl(application)}
                className="mt-3 block rounded-xl border border-teal-100 bg-white p-4 transition hover:border-teal-500"
              >
                <span className="flex items-center gap-1 font-semibold text-teal-800">
                  {application.candidate.name}
                  <ArrowUpRight size={14} />
                </span>
                <blockquote className="mt-1 leading-relaxed break-words text-slate-700">
                  {result.quote}
                </blockquote>
              </Link>
            )
          );
        })}
      </div>
    </details>
  );
}
