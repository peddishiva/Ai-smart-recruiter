'use client';
import { RotateCw } from 'lucide-react';

export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="panel w-full p-8">
        <h1 className="text-[22px] font-[650] tracking-[-0.025em] text-ink">
          We couldn’t open this page
        </h1>
        <p className="muted mt-2 mb-6">Check the connection to your workspace and try again.</p>
        <button type="button" className="btn btn-primary" onClick={reset}>
          <RotateCw size={15} />
          Retry
        </button>
      </div>
    </main>
  );
}
