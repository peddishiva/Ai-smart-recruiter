'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  ChevronsUpDown,
  CloudUpload,
  LayoutDashboard,
  Menu,
  Search,
  UsersRound,
  X,
} from 'lucide-react';
import type { Job, User } from '@/types';
import { Brand } from './Brand';
import { Logout } from './Account';
import { ThemeQuickToggle } from './theme';
import { Avatar, capitalize, closeDialogSmoothly } from './pipeline/shared';
import { m } from 'motion/react';
import { SPRING_INDICATOR } from './motion';

const nav = [
  { href: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/jobs', label: 'Jobs', Icon: BriefcaseBusiness },
  { href: '/candidates', label: 'Candidates', Icon: UsersRound },
  { href: '/interviews', label: 'Interviews', Icon: CalendarDays },
  { href: '/reports', label: 'Reports', Icon: BarChart3 },
  { href: '/upload-resumes', label: 'Upload résumés', Icon: CloudUpload },
];

function WorkspaceSearch() {
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  function show() {
    dialog.current?.showModal();
    search.current?.focus();
  }
  function close() {
    if (dialog.current) void closeDialogSmoothly(dialog.current);
  }
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (
        trigger.current?.offsetWidth &&
        e.key.toLowerCase() === 'k' &&
        (e.ctrlKey || e.metaKey) &&
        !document.querySelector('dialog:modal')
      ) {
        e.preventDefault();
        show();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);

  return (
    <>
      <button
        type="button"
        className="flex size-10 items-center justify-center gap-2 rounded-full text-ink-secondary hover:bg-surface-sunken lg:h-10 lg:w-full lg:justify-start lg:rounded-xl lg:bg-surface-hover lg:px-3"
        ref={trigger}
        onClick={show}
        title="Search candidates (Ctrl K)"
        aria-label="Search candidates"
      >
        <Search size={18} />
        <span className="hidden text-[13px] lg:inline">Search</span>
        <kbd className="ml-auto hidden text-[11px] text-ink-muted lg:inline">Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Search across jobs"
        className="sr-dialog fixed top-[10vh] mx-auto w-[min(94vw,600px)] rounded-[22px] bg-surface-elevated text-ink shadow-[var(--shadow-float)]"
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <form
          role="search"
          className="flex items-center gap-3 px-4 py-4 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            const q = search.current?.value.trim() || '';
            close();
            router.push('/candidates' + (q ? '?q=' + encodeURIComponent(q) : ''));
            e.currentTarget.reset();
          }}
        >
          <button
            aria-label="Run search"
            className="grid size-9 shrink-0 place-items-center text-accent-text"
          >
            <Search size={22} />
          </button>
          <input
            ref={search}
            className="min-w-0 flex-1 text-[18px] font-medium outline-none placeholder:text-ink-muted"
            placeholder="Search candidates"
            aria-label="Search candidates across jobs"
          />
          <button
            type="button"
            onClick={close}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunken text-ink-muted hover:text-ink"
            aria-label="Close search"
          >
            <X size={18} />
          </button>
        </form>
      </dialog>
    </>
  );
}

export function Shell({ jobs, user, children }: { jobs: Job[]; user: User; children: ReactNode }) {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const openJobs = jobs.filter((j) => j.status === 'open').slice(0, 6);
  const closeMenu = () => {
    if (menu.current) void closeDialogSmoothly(menu.current);
  };
  function current(href: string) {
    return path === href || path.startsWith(href + '/') ? 'page' : undefined;
  }
  const navigation = (
    <>
      {' '}
      <nav aria-label="Workspace" className="my-5 grid gap-1">
        {nav.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={closeMenu}
            aria-current={current(href)}
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] lg:text-[14px] font-medium tracking-[-.02em] hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-text"
          >
            <Icon size={19} />
            {label}
          </Link>
        ))}
      </nav>
      {openJobs.length > 0 && (
        <div className="mb-6 grid min-w-0 grid-cols-1 border-t border-line-subtle px-3 pt-5">
          <h2 className="mb-2 text-sm font-semibold text-ink-muted">Open jobs</h2>
          {openJobs.map((j) => (
            <Link
              key={j.id}
              onClick={closeMenu}
              href={'/jobs/' + j.id}
              className="flex min-w-0 items-center gap-3 py-2.5 text-[13px] hover:text-accent-text"
            >
              <span className="min-w-0 flex-1 truncate">{j.title}</span>
              <span className="tabular-nums text-ink-muted">{j.candidateCount}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="mt-auto border-t border-line-subtle pt-4">
        <Link
          href="/account"
          onClick={closeMenu}
          aria-current={current('/account')}
          className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-surface-hover aria-[current=page]:bg-accent-soft"
        >
          <Avatar name={user.name} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{user.name}</span>
            <span className="text-[13px] text-ink-muted">Account settings</span>
          </span>
        </Link>
        <div className="flex items-center justify-between py-1">
          <Logout />
          <ThemeQuickToggle compact />
        </div>
      </div>
    </>
  );
  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-surface-elevated focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[72px] flex-col items-center overflow-y-auto border-r border-line-subtle bg-surface px-3 py-5 sm:flex lg:w-[232px] lg:items-stretch lg:px-4 xl:w-[244px]">
        <Link
          href="/"
          aria-label="Smart Recruiter home"
          className="mb-6 hidden rounded-lg pl-2 pt-1 lg:flex"
        >
          <Brand />
        </Link>
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => menu.current?.showModal()}
          className="mb-4 grid size-10 place-items-center rounded-xl hover:bg-surface-hover lg:hidden"
        >
          <Menu size={20} />
        </button>
        <WorkspaceSearch />
        <div className="hidden lg:contents">{navigation}</div>
        <nav className="mt-5 grid gap-2 lg:hidden" aria-label="Workspace">
          {nav.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              aria-current={current(href)}
              className="grid size-11 place-items-center rounded-xl hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-text"
            >
              <Icon size={20} />
            </Link>
          ))}
        </nav>
        <Link href="/account" aria-label="Account settings" className="mt-auto pt-6 lg:hidden">
          <Avatar name={user.name} />
        </Link>
      </aside>
      <header className="glass-header sticky top-0 z-20 flex h-14 items-center justify-between px-3 sm:hidden">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => menu.current?.showModal()}
          className="grid size-10 place-items-center rounded-full hover:bg-surface-sunken"
        >
          <Menu size={21} />
        </button>
        <Link href="/" aria-label="Smart Recruiter home">
          <Brand />
        </Link>
        <WorkspaceSearch />
      </header>
      <dialog
        ref={menu}
        aria-label="Navigation"
        className="sr-drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(340px,92vw)] bg-surface p-0 text-ink shadow-[var(--shadow-float)]"
        onClick={(e) => {
          if (e.target === menu.current) closeMenu();
        }}
        onCancel={(e) => {
          e.preventDefault();
          closeMenu();
        }}
      >
        <div className="flex min-h-full flex-col p-5">
          <div className="flex items-center justify-between pl-2">
            <Brand />
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMenu}
              className="grid size-10 place-items-center rounded-full bg-surface-hover"
            >
              <X size={19} />
            </button>
          </div>
          {navigation}
        </div>
      </dialog>
      <div className="sm:ml-[72px] lg:ml-[232px] xl:ml-[244px]">
        <main
          id="content"
          className={`mx-auto min-w-0 px-4 pb-16 sm:px-6 xl:px-10 ${path === '/' ? 'max-w-[1192px]' : 'max-w-[1300px] pt-8 lg:pt-12'}`}
        >
          {children}
        </main>
      </div>
    </>
  );
}

const jobStatusTone: Record<string, string> = {
  open: 'bg-accent-soft text-accent-text',
  draft: 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]',
  paused: 'bg-[var(--warn-bg)] text-[var(--warn-fg)]',
  closed: 'bg-[var(--neutral-bg)] text-[var(--neutral-fg)]',
};

export function JobFrame({ job, jobs, children }: { job: Job; jobs: Job[]; children: ReactNode }) {
  const base = '/jobs/' + job.id;
  const path = usePathname();
  const router = useRouter();
  const isUpload = path.endsWith('/upload');
  const tabs = [
    ['', 'Overview'],
    ['/candidates', `Candidates (${job.candidateCount})`],
    ['/profile', 'Job details'],
    ...(isUpload ? [['/upload', 'Upload']] : []),
  ] as const;

  return (
    <div className="stack">
      <div>
        <div className="page-heading">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="page-title">{job.title}</h1>
              {jobs.length > 1 && (
                <label
                  title="Switch job"
                  className="relative grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-elevated text-ink-muted shadow-xs hover:border-line-strong hover:text-ink focus-within:ring-2 focus-within:ring-accent"
                >
                  <ChevronsUpDown size={15} />
                  <select
                    className="absolute inset-0 w-full cursor-pointer opacity-0"
                    aria-label="Switch job"
                    value={job.id}
                    onChange={(e) => router.push('/jobs/' + e.target.value)}
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} · {j.department || capitalize(j.status)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-[2px] text-[12px] font-medium ${jobStatusTone[job.status] ?? jobStatusTone.closed}`}
              >
                {job.status === 'open' && (
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                )}
                {capitalize(job.status)}
              </span>
              {[job.department, job.location, capitalize(job.employmentType)]
                .filter(Boolean)
                .map((part, i, arr) => (
                  <span key={i} className="inline-flex items-center gap-2">
                    <span className="break-words">{part}</span>
                    {i < arr.length - 1 && (
                      <span aria-hidden="true" className="text-line-strong">
                        ·
                      </span>
                    )}
                  </span>
                ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={base + '/edit'} className="btn">
              Edit job
            </Link>
            {!isUpload && job.status === 'open' && (
              <Link href={base + '/upload'} className="btn btn-primary">
                <CloudUpload size={16} /> Upload résumés
              </Link>
            )}
          </div>
        </div>
        <nav aria-label="Job" className="mt-5 flex gap-6 overflow-x-auto border-b border-line">
          {tabs.map(([suffix, name]) => {
            const active = suffix
              ? path.startsWith(base + suffix)
              : path === base || path.endsWith('/dashboard');
            return (
              <Link
                key={name}
                aria-current={active ? 'page' : undefined}
                href={base + suffix}
                className={`relative whitespace-nowrap pb-3 pt-1 text-[13.5px] font-medium transition-colors ${
                  active ? 'text-accent-text' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {name}
                {active && (
                  <m.span
                    layoutId="job-tab-underline"
                    transition={SPRING_INDICATOR}
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-accent"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </div>
  );
}
