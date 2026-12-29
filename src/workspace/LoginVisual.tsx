'use client';
import { useRef, useState, type PointerEvent } from 'react';
import { m, useReducedMotion } from 'motion/react';
import { Check, FileText, Pause, Play, Sparkles } from 'lucide-react';
import { EASE_OUT } from './motion';

/**
 * Original 3D-perspective animated résumé stack illustrating how raw documents
 * transform into structured, verifiable recruitment evidence. Uses abstract
 * geometric bars only (no fabricated candidate records or metrics).
 */
export function LoginVisual() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const animate = !prefersReduced && !paused;

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!animate || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx, y: ny });
  }

  function onPointerLeave() {
    setTilt({ x: 0, y: 0 });
  }

  return (
    <aside
      ref={containerRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative m-3 ml-0 hidden flex-col items-center justify-center overflow-hidden rounded-[22px] border border-[#193d38] bg-[#071917] p-12 text-white lg:flex"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 58% at 50% 34%, rgba(16, 128, 110, 0.34) 0%, rgba(7, 25, 23, 0) 70%), radial-gradient(circle at 82% 84%, rgba(67, 213, 184, 0.14) 0%, transparent 48%)',
      }}
    >
      {/* Subtle architectural dot grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage: 'radial-gradient(rgba(166, 240, 224, 0.55) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(ellipse 78% 72% at 50% 42%, black 20%, transparent 100%)',
        }}
      />

      {/* Top subtle specular horizon line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-[#6ce8cc]/45 to-transparent"
      />

      {/* 3D layered résumé composition */}
      <div
        aria-hidden="true"
        className="relative mb-10 flex h-[360px] w-full max-w-[490px] items-center justify-center"
        style={{ perspective: '1100px' }}
      >
        {/* Concentric calibrated guide rings */}
        <svg
          viewBox="0 0 460 360"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
        >
          <circle cx="230" cy="180" r="118" stroke="#6ce8cc" strokeOpacity="0.18" />
          <circle
            cx="230"
            cy="180"
            r="156"
            stroke="#6ce8cc"
            strokeOpacity="0.14"
            strokeDasharray="3 8"
          />
        </svg>

        {/* Ambient scene transform */}
        <m.div
          className="relative h-[300px] w-[390px]"
          style={{ transformStyle: 'preserve-3d' }}
          animate={{
            rotateX: animate ? -tilt.y * 8 + 2 : 2,
            rotateY: animate ? tilt.x * 10 - 2 : -2,
          }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
        >
          {/* Back sheet — Left */}
          <m.div
            className="absolute top-9 left-5 h-[228px] w-[178px] rounded-2xl border border-[#7ce8cf]/20 bg-gradient-to-br from-[#16423b]/80 to-[#0c2623]/90 p-5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.65)] backdrop-blur-sm"
            initial={{ opacity: 0.01, x: -20, rotate: -14 }}
            animate={{
              opacity: 1,
              x: animate ? -tilt.x * 14 : 0,
              y: animate ? [0, -7, 0] : 0,
              rotate: -14,
            }}
            transition={{
              opacity: { duration: 0.7, ease: EASE_OUT },
              rotate: { duration: 0.8, ease: EASE_OUT },
              x: { duration: 0.45, ease: EASE_OUT },
              y: animate ? { duration: 7.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 },
            }}
          >
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-[#6ce8cc]/15 ring-1 ring-inset ring-[#6ce8cc]/25" />
              <div className="flex-1 space-y-1.5">
                <div className="h-2 w-3/4 rounded-full bg-[#b9f7e7]/35" />
                <div className="h-1.5 w-1/2 rounded-full bg-[#b9f7e7]/20" />
              </div>
            </div>
            <div className="mt-6 space-y-2.5">
              <div className="h-1.5 w-full rounded-full bg-[#a8ebd9]/18" />
              <div className="h-1.5 w-5/6 rounded-full bg-[#a8ebd9]/18" />
              <div className="h-1.5 w-4/5 rounded-full bg-[#a8ebd9]/14" />
              <div className="h-1.5 w-3/5 rounded-full bg-[#a8ebd9]/14" />
            </div>
            <div className="mt-8 flex gap-1.5">
              <div className="h-4 w-12 rounded-full bg-[#43d5b8]/18" />
              <div className="h-4 w-10 rounded-full bg-[#43d5b8]/12" />
            </div>
          </m.div>

          {/* Back sheet — Right */}
          <m.div
            className="absolute top-12 right-5 h-[222px] w-[172px] rounded-2xl border border-[#7ce8cf]/18 bg-gradient-to-br from-[#133a34]/75 to-[#0a211e]/90 p-5 shadow-[0_24px_50px_-14px_rgba(0,0,0,0.65)] backdrop-blur-sm"
            initial={{ opacity: 0.01, x: 20, rotate: 12 }}
            animate={{
              opacity: 1,
              x: animate ? -tilt.x * 10 : 0,
              y: animate ? [3, -6, 3] : 0,
              rotate: 12,
            }}
            transition={{
              opacity: { duration: 0.75, delay: 0.08, ease: EASE_OUT },
              rotate: { duration: 0.85, ease: EASE_OUT },
              x: { duration: 0.45, ease: EASE_OUT },
              y: animate ? { duration: 6.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 },
            }}
          >
            <div className="h-2.5 w-2/3 rounded-full bg-[#b9f7e7]/30" />
            <div className="mt-2 h-1.5 w-2/5 rounded-full bg-[#b9f7e7]/16" />
            <div className="mt-6 space-y-2.5">
              <div className="h-1.5 w-full rounded-full bg-[#a8ebd9]/16" />
              <div className="h-1.5 w-4/5 rounded-full bg-[#a8ebd9]/22" />
              <div className="h-1.5 w-11/12 rounded-full bg-[#a8ebd9]/14" />
              <div className="h-1.5 w-2/3 rounded-full bg-[#a8ebd9]/14" />
            </div>
            <div className="mt-9 flex items-center gap-2">
              <span className="grid size-6 place-items-center rounded-md bg-[#43d5b8]/18 text-[#7ef0d6]">
                <FileText size={12} />
              </span>
              <div className="h-1.5 w-14 rounded-full bg-[#b9f7e7]/20" />
            </div>
          </m.div>

          {/* Foreground primary résumé sheet */}
          <m.div
            className="absolute top-3 left-1/2 h-[268px] w-[212px] -translate-x-1/2 overflow-hidden rounded-[20px] border border-[#b9f5e6]/45 bg-gradient-to-b from-[#ffffff] to-[#eef7f4] p-5 text-[#132926] shadow-[0_32px_70px_-14px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.95)]"
            initial={{ opacity: 0.01, y: 14, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: animate ? [0, -8, 0] : 0,
              x: animate ? tilt.x * 8 : 0,
              scale: 1,
            }}
            transition={{
              opacity: { duration: 0.65, ease: EASE_OUT },
              scale: { duration: 0.75, ease: EASE_OUT },
              x: { duration: 0.4, ease: EASE_OUT },
              y: animate ? { duration: 8.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 },
            }}
          >
            {/* Precision scanning beam */}
            {animate && (
              <div
                className="sr-login-scan pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-[#009b86]/12 to-[#009b86]/35"
                style={{ borderBottom: '1.5px solid #00a38e' }}
              />
            )}

            {/* Header block */}
            <div className="relative flex items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#dff4ee] ring-1 ring-inset ring-[#b0e2d4]">
                <svg viewBox="0 0 24 24" className="size-5 text-[#007467]" fill="none">
                  <circle cx="12" cy="8.5" r="3.4" stroke="currentColor" strokeWidth="1.8" />
                  <path
                    d="M5.5 19c1.2-3.4 3.7-5 6.5-5s5.3 1.6 6.5 5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-2.5 w-4/5 rounded-full bg-[#153531]/80" />
                <div className="h-1.5 w-3/5 rounded-full bg-[#4b6f69]/35" />
              </div>
            </div>

            {/* Abstract evidence lines */}
            <div className="relative mt-6 space-y-2.5">
              <div className="h-1.5 w-full rounded-full bg-[#1f423c]/12" />
              <div className="flex items-center gap-1.5">
                <div className="h-2 w-10 rounded-full bg-[#007d70]/75" />
                <div className="h-1.5 flex-1 rounded-full bg-[#1f423c]/12" />
              </div>
              <div className="h-1.5 w-11/12 rounded-full bg-[#1f423c]/12" />
              <div className="flex items-center gap-1.5">
                <div className="h-1.5 w-6 rounded-full bg-[#1f423c]/12" />
                <div className="h-2 w-16 rounded-full bg-[#007d70]/60" />
                <div className="h-1.5 flex-1 rounded-full bg-[#1f423c]/12" />
              </div>
              <div className="h-1.5 w-4/5 rounded-full bg-[#1f423c]/10" />
            </div>

            {/* Criterion bars */}
            <div className="relative mt-6 space-y-2 rounded-xl border border-[#d6ebe4] bg-[#f4fbf8] p-3">
              <div className="flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#d9ece6]">
                  <span className="block h-full w-4/5 rounded-full bg-[#007d70]" />
                </span>
                <span className="size-1.5 rounded-full bg-[#007d70]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#d9ece6]">
                  <span className="block h-full w-3/5 rounded-full bg-[#2568ab]" />
                </span>
                <span className="size-1.5 rounded-full bg-[#2568ab]" />
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#d9ece6]">
                  <span className="block h-full w-11/12 rounded-full bg-[#7a56c8]" />
                </span>
                <span className="size-1.5 rounded-full bg-[#7a56c8]" />
              </div>
            </div>

            {/* Abstract tags */}
            <div className="relative mt-4 flex gap-1.5">
              <span className="h-5 w-14 rounded-full bg-[#e0f4ee] ring-1 ring-inset ring-[#b8e2d6]" />
              <span className="h-5 w-16 rounded-full bg-[#e0f4ee] ring-1 ring-inset ring-[#b8e2d6]" />
              <span className="h-5 w-11 rounded-full bg-[#edf1f3]" />
            </div>
          </m.div>

          {/* Floating glass signal badge — Right */}
          <m.div
            className="absolute -right-5 bottom-3 flex items-center gap-2.5 rounded-2xl border border-[#96f2dc]/30 bg-[#0d2d28]/88 px-3.5 py-2.5 shadow-[0_18px_36px_-10px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md"
            animate={{
              x: animate ? tilt.x * 16 : 0,
              y: animate ? [2, -5, 2] : 0,
            }}
            transition={{
              x: { duration: 0.35, ease: EASE_OUT },
              y: animate ? { duration: 5.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 },
            }}
          >
            <span className="grid size-7 place-items-center rounded-full bg-[#43d5b8]/22 text-[#69ecd0] ring-1 ring-inset ring-[#69ecd0]/35">
              <Check size={14} strokeWidth={2.4} />
            </span>
            <div className="leading-tight">
              <span className="block text-[12px] font-semibold text-white">Criteria matched</span>
              <span className="block text-[11px] text-[#a7dcd0]">Verbatim source cited</span>
            </div>
          </m.div>

          {/* Floating glass signal badge — Left */}
          <m.div
            className="absolute top-6 -left-6 flex items-center gap-2 rounded-full border border-[#96f2dc]/28 bg-[#0d2d28]/88 px-3 py-1.5 shadow-[0_14px_28px_-10px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md"
            animate={{
              x: animate ? tilt.x * 12 : 0,
              y: animate ? [-3, 4, -3] : 0,
            }}
            transition={{
              x: { duration: 0.35, ease: EASE_OUT },
              y: animate ? { duration: 6.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 },
            }}
          >
            <Sparkles size={12.5} className="text-[#69ecd0]" />
            <span className="text-[11.5px] font-medium text-[#e0faf4]">On-device AI search</span>
          </m.div>
        </m.div>
      </div>

      {/* Editorial headline */}
      <div className="relative max-w-[420px] text-center">
        <h2 className="text-[32px] font-[640] leading-[1.14] tracking-[-0.035em] text-balance text-white xl:text-[36px]">
          See the evidence behind every match.
        </h2>
        <p className="mx-auto mt-3.5 max-w-[360px] text-[15px] leading-relaxed text-[#b2dfd4]">
          Review résumés side by side, keep track of decisions and plan your next interview.
        </p>
      </div>

      {/* WCAG 2.2.2 Pause/Play control for ambient motion */}
      {!prefersReduced && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Play background animation' : 'Pause background animation'}
          title={paused ? 'Play animation' : 'Pause animation'}
          className="absolute right-5 bottom-5 grid size-8 place-items-center rounded-full border border-[#6ce8cc]/25 bg-[#0a2320]/80 text-[#b4e7db] backdrop-blur-sm transition-colors hover:border-[#6ce8cc]/50 hover:text-white"
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>
      )}
    </aside>
  );
}
