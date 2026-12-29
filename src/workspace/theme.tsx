'use client';
import { useSyncExternalStore } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function readStored(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : 'system';
  } catch {
    return 'system';
  }
}

function systemIsDark() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyMeta(pref: ThemePreference) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) meta.content = pref === 'system' ? 'light dark' : pref;
}

export function setThemePreference(pref: ThemePreference) {
  try {
    if (pref === 'system') window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Still apply in-memory even if storage is blocked.
  }
  applyMeta(pref);
  notify();
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (typeof window === 'undefined') return () => listeners.delete(callback);
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const onMedia = () => callback();
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      applyMeta(readStored());
      callback();
    }
  };
  media.addEventListener('change', onMedia);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    media.removeEventListener('change', onMedia);
    window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): string {
  const pref = readStored();
  const sys = systemIsDark() ? 'dark' : 'light';
  return `${pref}:${sys}`;
}

export function useTheme() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => 'system:light');
  const [pref, sys] = raw.split(':') as [ThemePreference, 'light' | 'dark'];
  const resolved: 'light' | 'dark' = pref === 'system' ? sys : pref;

  // Two-state toggle semantics: switching back to match OS removes the override.
  function toggle() {
    const next: 'light' | 'dark' = resolved === 'dark' ? 'light' : 'dark';
    setThemePreference(next === sys ? 'system' : next);
  }

  return {
    preference: pref,
    systemScheme: sys,
    resolved,
    setPreference: setThemePreference,
    toggle,
  };
}

export function ThemeQuickToggle({ compact = false }: { compact?: boolean }) {
  const { resolved, toggle } = useTheme();
  const isDark = resolved === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={
        compact
          ? 'grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink'
          : 'inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-ink-secondary hover:bg-surface-hover hover:text-ink'
      }
    >
      {isDark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
      {!compact && <span>{isDark ? 'Light mode' : 'Dark mode'}</span>}
    </button>
  );
}

export function ThemeSelector() {
  const { preference, systemScheme, setPreference } = useTheme();
  const options: { id: ThemePreference; label: string; hint: string; Icon: typeof Sun }[] = [
    {
      id: 'system',
      label: 'System',
      hint: `Currently ${systemScheme}`,
      Icon: Monitor,
    },
    { id: 'light', label: 'Light', hint: 'Bright neutral canvas', Icon: Sun },
    { id: 'dark', label: 'Dark', hint: 'Low-glare charcoal surface', Icon: Moon },
  ];

  return (
    <div role="radiogroup" aria-label="Color theme" className="grid gap-2.5 sm:grid-cols-3">
      {options.map(({ id, label, hint, Icon }) => {
        const selected = preference === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(id)}
            className={
              'flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all ' +
              (selected
                ? 'border-accent bg-accent-soft text-accent-text shadow-[0_0_0_1px_var(--accent)]'
                : 'border-line bg-surface-elevated text-ink hover:border-line-strong hover:bg-surface-hover')
            }
          >
            <span
              className={
                'grid size-8 place-items-center rounded-lg ' +
                (selected ? 'bg-surface text-accent-text shadow-xs' : 'bg-surface-sunken text-ink-muted')
              }
            >
              <Icon size={16} aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[13.5px] font-semibold leading-tight text-ink">
                {label}
              </span>
              <span className="mt-0.5 block text-[12px] text-ink-muted">{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
