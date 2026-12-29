'use client';
import { useState, type FormEvent } from 'react';
import { Search, Sparkles } from 'lucide-react';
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
    <section className="panel p-5 sm:p-6">
      <h2 className="section-title flex items-center gap-2">
        <Sparkles size={19} className="text-teal-700" />
        AI résumé search
      </h2>
      <p className="muted mt-2 leading-relaxed">
        Find passages related to a skill or responsibility. Local AI looks for similar meaning. Check the
        original wording before deciding.
      </p>
      <form onSubmit={find} className="mt-4 flex flex-wrap items-center gap-2">
        <input
          className="field min-w-36 flex-1"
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
          <Search size={16} />
          {busy ? 'Searching…' : 'Find passages'}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
      <div aria-live="polite">
        {result?.map((passage, i) => (
          <blockquote
            key={i}
            className="mt-4 border-l-2 border-teal-500 bg-teal-50/60 px-4 py-3 leading-relaxed break-words text-slate-700"
          >
            {passage}
          </blockquote>
        ))}
        {result?.length === 0 && (
          <p className="muted mt-3">No close passages found. Check the original résumé for details.</p>
        )}
      </div>
    </section>
  );
}
