import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-6 py-28 text-center">
      <h1 className="page-title">Page unavailable</h1>
      <p className="muted my-5">This page may have been removed or belongs to another workspace.</p>
      <Link className="btn btn-primary" href="/">
        Return to dashboard
      </Link>
    </main>
  );
}
