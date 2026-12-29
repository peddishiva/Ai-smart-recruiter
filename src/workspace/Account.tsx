'use client';
import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { api } from './api';
import { ThemeSelector } from './theme';
import type { User } from '@/types';

function Password({ current = false, login = false }: { current?: boolean; login?: boolean }) {
  const [visible, toggle] = useState(false);
  const name = current ? 'currentPassword' : 'password';
  return (
    <div>
      <label className="label" htmlFor={name}>
        {current ? 'Current password' : 'Password'}
      </label>
      <div className="relative">
        <input
          className="field pr-11"
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={login || current ? 'current-password' : 'new-password'}
          minLength={10}
          maxLength={256}
          required
          placeholder={login || current ? 'Enter your password' : 'At least 10 characters'}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-ink-subtle hover:text-ink"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff size={16.5} /> : <Eye size={16.5} />}
        </button>
      </div>
    </div>
  );
}

function useAccount() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError('');
    try {
      const body = JSON.stringify(Object.fromEntries(new FormData(form)));
      await api('/api/auth/' + action, { method: 'POST', body });
      if (action !== 'password') window.location.replace('/');
      else form.reset();
      return true;
    } catch (error) {
      setError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { error, setError, busy, submit };
}

export function AuthForm({ registration }: { registration: boolean }) {
  const [creating, create] = useState(false);
  const { error, setError, busy, submit } = useAccount();
  return (
    <div className="w-full">
      <h1 className="text-[28px] font-[660] leading-[1.18] tracking-[-0.032em] text-ink sm:text-[31px]">
        {creating ? 'Create your workspace' : 'Welcome back'}
      </h1>
      <p className="muted mt-2">
        {creating
          ? 'Start reviewing candidates for your first job.'
          : 'Sign in to your recruiting workspace.'}
      </p>
      <form className="mt-7 grid gap-4" onSubmit={(e) => submit(e, creating ? 'register' : 'login')}>
        {creating && (
          <label>
            <span className="label">Full name</span>
            <input
              className="field"
              autoComplete="name"
              placeholder="Your name"
              name="name"
              maxLength={80}
              required
            />
          </label>
        )}
        <label>
          <span className="label">Email address</span>
          <input
            className="field"
            name="email"
            autoComplete="email"
            type="email"
            placeholder="you@company.com"
            maxLength={254}
            required
          />
        </label>
        <Password login={!creating} />
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2.5 text-[13px] text-danger-fg"
          >
            {error}
          </p>
        )}
        <button disabled={busy} className="btn btn-primary mt-1.5 min-h-[42px] text-[14px]">
          {busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
          <ArrowRight size={15} />
        </button>
      </form>
      {registration && (
        <div className="mt-6 text-center text-[13.5px] text-ink-muted">
          {creating ? 'Already have an account?' : 'New to Smart Recruiter?'}{' '}
          <button
            type="button"
            className="font-semibold text-accent-text hover:underline"
            disabled={busy}
            onClick={() => {
              create(!creating);
              setError('');
            }}
          >
            {creating ? 'Sign in' : 'Create account'}
          </button>
        </div>
      )}
    </div>
  );
}

export function Logout({ compact = false }: { compact?: boolean }) {
  const [error, setError] = useState(false);
  return (
    <button
      type="button"
      aria-label={error ? 'Retry sign out' : 'Sign out'}
      title={error ? 'Retry sign out' : 'Sign out'}
      className={
        compact
          ? 'grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink'
          : 'inline-flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink'
      }
      onClick={async () => {
        try {
          await api('/api/auth/logout', { method: 'POST' });
          window.location.replace('/login');
        } catch {
          setError(true);
        }
      }}
    >
      <LogOut size={15.5} aria-hidden="true" />
      {!compact && <span>{error ? 'Retry sign out' : 'Sign out'}</span>}
    </button>
  );
}

export function Account({ user }: { user: User }) {
  const { error, busy, submit } = useAccount();
  const [done, setDone] = useState(false);
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="stack max-w-[700px]">
      <div>
        <h1 className="page-title">Account</h1>
        <p className="muted mt-1">Manage your workspace preferences and sign-in security.</p>
      </div>

      <section className="panel flex items-center gap-4 p-5 sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-[15px] font-semibold text-accent-text ring-1 ring-inset ring-accent-border">
          {initials || '?'}
        </span>
        <div className="min-w-0 flex-1 break-words">
          <h2 className="text-[16px] font-semibold text-ink">{user.name}</h2>
          <p className="text-[13.5px] text-ink-muted">{user.email}</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[12px] font-medium text-accent-text sm:inline-flex">
          <ShieldCheck size={14} /> Private workspace
        </span>
      </section>

      <section className="panel space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-sunken text-ink-secondary">
            <Palette size={16} />
          </span>
          <div>
            <h2 className="section-title">Appearance</h2>
            <p className="muted mt-0.5 text-[13px]">
              Follow your operating system theme or choose a fixed workspace appearance.
            </p>
          </div>
        </div>
        <ThemeSelector />
      </section>

      <form
        className="panel grid gap-4 p-5 sm:p-6"
        onSubmit={async (e) => {
          setDone(false);
          setDone(await submit(e, 'password'));
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-sunken text-ink-secondary">
            <KeyRound size={16} />
          </span>
          <div>
            <h2 className="section-title">Change password</h2>
            <p className="muted mt-0.5 text-[13px]">
              Updating your password signs you out on other devices.
            </p>
          </div>
        </div>
        <div className="grid gap-4 pt-1 sm:grid-cols-2">
          <Password current />
          <Password />
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[13px] text-danger-fg"
          >
            {error}
          </p>
        )}
        {done && (
          <p
            role="status"
            className="inline-flex items-center gap-2 rounded-lg border border-accent-border bg-accent-soft px-3 py-2 text-[13px] font-medium text-accent-text"
          >
            <CheckCircle2 size={15} />
            Password updated.
          </p>
        )}
        <div>
          <button className="btn btn-primary" disabled={busy}>
            <KeyRound size={15} />
            Update password
          </button>
        </div>
      </form>
    </div>
  );
}
