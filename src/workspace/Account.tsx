'use client';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { api } from './api';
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
          className="absolute inset-y-0 right-0 px-3 text-slate-500"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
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
      <h1 className="text-[32px] leading-tight font-[690] tracking-[-.045em] text-slate-900">
        {creating ? 'Create your workspace' : 'Welcome back'}
      </h1>
      <p className="muted mt-2">
        {creating
          ? 'Start reviewing candidates for your first job.'
          : 'Sign in to your recruiting workspace.'}
      </p>
      <form className="mt-8 grid gap-5" onSubmit={(e) => submit(e, creating ? 'register' : 'login')}>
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
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button disabled={busy} className="btn btn-primary mt-1 min-h-11">
          {busy ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}
          <ArrowRight size={16} />
        </button>
      </form>
      {registration && (
        <div className="mt-6 text-center text-sm text-slate-600">
          {creating ? 'Already have an account?' : 'New to Smart Recruiter?'}{' '}
          <button
            className="font-semibold text-teal-700 hover:underline"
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

export function Logout() {
  const [error, setError] = useState(false);
  return (
    <button
      className="nav-link w-full"
      onClick={async () => {
        try {
          await api('/api/auth/logout', { method: 'POST' });
          window.location.replace('/login');
        } catch {
          setError(true);
        }
      }}
    >
      <LogOut size={18} />
      {error ? 'Retry sign out' : 'Sign out'}
    </button>
  );
}

export function Account({ user }: { user: User }) {
  const { error, busy, submit } = useAccount();
  const [done, setDone] = useState(false);
  return (
    <div className="stack max-w-2xl">
      <h1 className="page-title">Account</h1>
      <div className="panel flex items-center gap-4 p-6">
        <ShieldCheck className="text-teal-700" size={26} />
        <div className="min-w-0 break-words">
          <h2 className="section-title">{user.name}</h2>
          <p className="muted">{user.email}</p>
        </div>
      </div>
      <form
        className="panel grid gap-5 p-6"
        onSubmit={async (e) => {
          setDone(false);
          setDone(await submit(e, 'password'));
        }}
      >
        <div>
          <h2 className="section-title">Change password</h2>
          <p className="muted mt-1">Updating your password signs you out on other devices.</p>
        </div>
        <Password current />
        <Password />
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        {done && (
          <p role="status" className="text-teal-700">
            Password updated.
          </p>
        )}
        <button className="btn btn-primary justify-self-start" disabled={busy}>
          <KeyRound size={16} />
          Update password
        </button>
      </form>
    </div>
  );
}
