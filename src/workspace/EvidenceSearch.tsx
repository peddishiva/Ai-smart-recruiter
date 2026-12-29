'use client';
import { useState, type FormEvent } from 'react';
import { LoaderCircle, Search, Sparkles } from 'lucide-react';
import type { Job } from '@/types';
import { api } from './api';

export function EvidenceSearch({ job, id }: { job: Job; id: string }) {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, show] = useState<string[]>();

  async function find(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    show(undefined);
    try {
      const data = await api<string[]>('/api/jobs/' + job.id + '/applications/' + id + '/evidence', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      show(data);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="panel relative overflow-hidden border-accent-border/80 p-5 sm:p-6"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 92% 0%, var(--accent-soft) 0%, transparent 55%)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-accent-text">
            <Sparkles size={15} />
          </span>
          AI résumé search
        </h2>
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted ring-1 ring-inset ring-line">
          On-device MiniLM
        </span>
      </div>
      <p className="muted mt-2 max-w-[65ch] text-[13px] leading-relaxed">
        Find passages related to a skill or responsibility. Local AI looks for similar meaning.
        Check the original wording before deciding.
      </p>
      <form onSubmit={find} className="mt-4 flex flex-wrap items-center gap-2">
        <input
          className="field min-w-44 flex-1 bg-surface-elevated"
          required
          aria-label="Search résumé by meaning"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            show(undefined);
          }}
          disabled={busy}
          maxLength={300}
          placeholder="e.g. Leading a team through a migration"
        />
        <button disabled={busy || !query.trim()} className="btn btn-primary">
          {busy ? <LoaderCircle size={15} className="motion-safe:animate-spin" /> : <Search size={15} />}
          {busy ? 'Searching…' : 'Find passages'}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-[13px] text-danger-fg">
          {error}
        </p>
      )}
      <div aria-live="polite" className="space-y-2.5">
        {result?.map((passage, i) => (
          <blockquote
            key={i}
            className="mt-3 rounded-xl border border-accent-border bg-accent-soft/55 px-4 py-3 text-[13.5px] leading-relaxed break-words text-ink-secondary"
          >
            {passage}
          </blockquote>
        ))}
        {result?.length === 0 && (
          <p className="muted mt-3 text-[13px]">
            No close passages found. Check the original résumé for details.
          </p>
        )}
      </div>
    </section>
  );
}
