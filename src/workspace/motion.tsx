'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LazyMotion, MotionConfig, domAnimation, m, useReducedMotion } from 'motion/react';

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const SPRING_INDICATOR = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.9,
};

export const DURATION = {
  hover: 0.16,
  press: 0.12,
  dropdown: 0.2,
  modal: 0.26,
  card: 0.34,
  page: 0.38,
  hero: 0.85,
} as const;

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user" transition={{ duration: DURATION.card, ease: EASE_OUT }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/**
 * Subtle, compositor-only entrance that keeps content readable immediately
 * and never replays aggressively during minor data updates.
 */
export function Reveal({
  children,
  delay = 0,
  y = 10,
  className,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  return (
    <m.div
      className={className}
      initial={{ opacity: 0.01, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: DURATION.card, delay, ease: EASE_OUT }}
    >
      {children}
    </m.div>
  );
}

/**
 * Smoothly interpolates numeric KPI values / match scores between changes
 * while rendering the exact server value during SSR and under reduced motion.
 */
export function AnimatedNumber({
  value,
  suffix = '',
  duration = 520,
}: {
  value: number;
  suffix?: string;
  duration?: number;
}) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previousRef = useRef<number | null>(null);

  useEffect(() => {
    const prev = previousRef.current;
    previousRef.current = value;
    if (prefersReduced) return;
    // Animate gently on initial mount only when meaningful; on updates interpolate from prev.
    const from = prev === null ? Math.round(value * 0.45) : prev;
    if (from === value) return;
    let frame = 0;
    const start = performance.now();

    function tick(now: number) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, prefersReduced]);

  return (
    <span className="tabular-nums">
      {prefersReduced ? value : display}
      {suffix}
    </span>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`sr-skeleton rounded-md bg-[linear-gradient(90deg,var(--surface-sunken)_25%,var(--surface-hover)_50%,var(--surface-sunken)_75%)] bg-[length:200%_100%] ${className}`}
    />
  );
}
