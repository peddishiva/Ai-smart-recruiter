'use client';
export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-28 text-center">
      <h1 className="page-title">We couldn’t open this page</h1>
      <p className="muted my-5">Check the connection to your workspace and try again.</p>
      <button className="btn btn-primary" onClick={reset}>
        Retry
      </button>
    </main>
  );
}
