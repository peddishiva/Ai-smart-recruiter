import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="panel w-full p-8">
        <h1 className="text-[22px] font-[650] tracking-[-0.025em] text-ink">Page unavailable</h1>
        <p className="muted mt-2 mb-6">
          This page may have been removed or belongs to another workspace.
        </p>
        <Link className="btn btn-primary" href="/">
          <ArrowLeft size={15} />
          Return to dashboard
        </Link>
      </div>
    </main>
  );
}
