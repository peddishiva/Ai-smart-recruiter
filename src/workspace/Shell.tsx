'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  ChevronsUpDown,
  CloudUpload,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings2,
  UsersRound,
  X,
} from 'lucide-react';
import type { Job, User } from '@/types';
import { Brand } from './Brand';
import { Logout } from './Account';

const nav = [
  { href: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/jobs', label: 'Jobs', Icon: BriefcaseBusiness },
  { href: '/candidates', label: 'Candidates', Icon: UsersRound },
  { href: '/interviews', label: 'Interviews', Icon: CalendarDays },
  { href: '/reports', label: 'Reports', Icon: BarChart3 },
  { href: '/upload-resumes', label: 'Upload résumés', Icon: CloudUpload },
];

function Sidebar({ user, jobs, close }: { user: User; jobs: Job[]; close?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex min-h-[76px] items-center justify-between px-5">
        <Link onClick={close} href="/" aria-label="Smart Recruiter home">
          <Brand />
        </Link>
        {close && (
          <button onClick={close} aria-label="Close menu">
            <X size={20} />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto px-4 pt-4">
        <nav className="grid gap-1" aria-label="Workspace">
          {nav.map(({ href, label, Icon }) => (
            <Link
              onClick={close}
              className="nav-link"
              key={href}
              href={href}
              aria-current={
                path === href || (href !== '/' && path.startsWith(href + '/')) ? 'page' : undefined
              }
            >
              <Icon size={19} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mx-2 mt-7 border-t border-slate-100 pt-6">
          <div className="mb-2 flex items-center justify-between pl-1">
            <span className="eyebrow text-slate-500">Open jobs</span>
            <Link
              onClick={close}
              className="rounded p-1 text-slate-500 hover:bg-teal-50 hover:text-teal-700"
              href="/jobs/create"
              aria-label="Add a job"
            >
              <Plus size={17} />
            </Link>
          </div>
          {jobs
            .filter((j) => j.status === 'open')
            .slice(0, 5)
            .map((j) => (
              <Link
                onClick={close}
                key={j.id}
                href={'/jobs/' + j.id}
                className="group flex items-center gap-2.5 rounded-md px-1.5 py-2.5 text-[13px] font-medium text-slate-600 hover:bg-slate-50 hover:text-teal-800"
              >
                <span className="size-2 shrink-0 rounded-[3px] bg-teal-500" />
                <span className="min-w-0 truncate">{j.title}</span>
                <ArrowUpRight className="ml-auto opacity-0 group-hover:opacity-100" size={13} />
              </Link>
            ))}
          {!jobs.some((job) => job.status === 'open') && (
            <p className="p-1 text-[13px] leading-relaxed text-slate-500">
              Open roles will appear here.
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-4">
        <Link onClick={close} className="nav-link px-2" href="/account">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e2eee9] text-xs font-bold text-teal-800">
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join('')
              .toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs font-normal text-slate-500">Account settings</p>
          </div>
          <Settings2 size={16} className="ml-auto" />
        </Link>
        <Logout />
      </div>
    </div>
  );
}

export function Shell({ jobs, user, children }: { jobs: Job[]; user: User; children: ReactNode }) {
  const menu = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const path = usePathname();
  const router = useRouter();
  const label =
    nav.find((item) => item.href === path || (item.href !== '/' && path.startsWith(item.href + '/')))
      ?.label || 'Account';
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);
  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-4"
      >
        Skip to content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[236px] border-r border-slate-200 lg:block">
        <Sidebar user={user} jobs={jobs} />
      </aside>
      <dialog
        ref={menu}
        aria-label="Navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72"
        onClick={(e) => {
          if (e.target === menu.current) menu.current?.close();
        }}
      >
        <Sidebar user={user} jobs={jobs} close={() => menu.current?.close()} />
      </dialog>
      <div className="min-w-0 lg:ml-[236px]">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-[70px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => menu.current?.showModal()}
              aria-label="Open menu"
              className="rounded-md p-1 lg:hidden"
            >
              <Menu size={23} />
            </button>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              Workspace <ChevronRight size={15} />
              <span className="font-medium text-slate-800">{label}</span>
            </div>
            <form
              className="relative min-w-0 flex-1 sm:max-w-[320px]"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = search.current?.value.trim() || '';
                router.push('/candidates' + (q ? '?q=' + encodeURIComponent(q) : ''));
                e.currentTarget.reset();
              }}
            >
              <button
                aria-label="Search candidates"
                className="absolute inset-y-0 left-0 pl-3 text-slate-500"
              >
                <Search size={17} />
              </button>
              <input
                ref={search}
                aria-label="Search candidates across jobs"
                placeholder="Search candidates…"
                className="field min-h-9 border-slate-200 bg-slate-50 py-2 pr-4 pl-10 text-[13px] shadow-none sm:pr-16"
              />
              <kbd className="absolute inset-y-2 right-2 hidden items-center rounded border border-slate-200 bg-white px-1.5 text-[10px] text-slate-500 sm:flex">
                Ctrl K
              </kbd>
            </form>
          </div>
        </header>
        <main
          id="content"
          className="mx-auto min-w-0 max-w-[1440px] px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8"
        >
          {children}
        </main>
      </div>
    </>
  );
}

export function JobFrame({ job, jobs, children }: { job: Job; jobs: Job[]; children: ReactNode }) {
  const base = '/jobs/' + job.id;
  const path = usePathname();
  const router = useRouter();
  const isUpload = path.endsWith('/upload');
  return (
    <div className="stack">
      <div>
        <div className="page-heading">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="page-title">{job.title}</h1>
              {jobs.length > 1 && (
                <label className="relative rounded border border-slate-200 bg-white p-1 text-slate-600 focus-within:ring-2 focus-within:ring-teal-600">
                  <ChevronsUpDown size={17} />
                  <select
                    className="absolute inset-0 w-full opacity-0"
                    aria-label="Switch job"
                    value={job.id}
                    onChange={(e) => router.push('/jobs/' + e.target.value)}
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} · {j.department || j.status}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] break-words text-slate-600">
              <span
                className={
                  'rounded-md px-2 py-0.5 text-xs font-semibold capitalize ' +
                  (job.status === 'open' ? 'bg-teal-100 text-teal-800' : 'bg-slate-200')
                }
              >
                {job.status}
              </span>
              {[job.department, job.location, job.employmentType].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={base + '/edit'} className="btn">
              Edit job
            </Link>
            {!isUpload && job.status === 'open' && (
              <Link href={base + '/upload'} className="btn btn-primary">
                <CloudUpload size={17} /> Upload résumés
              </Link>
            )}
          </div>
        </div>
        <nav
          aria-label="Job"
          className="mt-5 flex gap-5 overflow-auto border-b border-slate-200 sm:gap-7"
        >
          {[
            ['', 'Overview'],
            ['/candidates', 'Candidates (' + job.candidateCount + ')'],
            ['/profile', 'Job details'],
            ...(isUpload ? [['/upload', 'Upload']] : []),
          ].map(([suffix, name]) => {
            const active = suffix
              ? path.startsWith(base + suffix)
              : path === base || path.endsWith('/dashboard');
            return (
              <Link
                key={name}
                aria-current={active ? 'page' : undefined}
                href={base + suffix}
                className={
                  'whitespace-nowrap border-b-2 py-3 font-medium ' +
                  (active
                    ? 'border-teal-700 text-teal-700'
                    : 'border-transparent text-slate-600 hover:text-teal-700')
                }
              >
                {name}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </div>
  );
}
