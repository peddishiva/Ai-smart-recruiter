# UI Redesign Plan — AI Smart Recruiter

> Historical design draft. The integrated dashboard uses blue accents, a left sidebar with a tablet icon rail, an expandable review queue and a seven-day agenda. See [the current styles](src/app/globals.css) and [dashboard](src/workspace/insights/Dashboard.tsx) for the implementation. Design targets below are not test results.

**Date:** 29 December 2026
**Scope:** Full frontend visual, structural, motion, dark-mode, and responsive redesign while preserving 100% of backend logic, SQLite schema, authentication, extraction/OCR, local MiniLM semantic search, API contracts, routes, and E2E selectors.

---

## 1. Visual Audit Summary (Baseline Findings)

15 baseline screenshots across desktop (`1440×900`) and mobile (`390×844`) were captured against an isolated synthetic SQLite database and reviewed:

| Route / Area | Observed Baseline Weaknesses | Redesign Action |
|---|---|---|
| **Global System** | Flat `#f6f8f9` canvas with uniform `#dfe6ea` bordered white boxes; no dark mode; zero motion choreography; unstyled native checkboxes and select chrome. | Tokenized light/dark surfaces with `color-scheme: light dark`, `light-dark()` tokens, subtle inner specular highlights, refined borders, ambient layered shadows, themed browser UI (`::selection`, `scrollbar-color`, `accent-color`), and centralized Motion system. |
| **Login (`/login`)** | Static flat vector magnifying-glass illustration with chunky strokes and stars; form feels bare. | Split-screen preserved. Left side refined for distraction-free speed with subtle surface hierarchy. Right side reimagined as an original 3D-perspective floating résumé stack with directional lighting, ambient breathing float, pointer-responsive parallax, live subtle scanning beam, matched-criterion callouts, and an unobtrusive pause control (WCAG 2.2.2). |
| **Shell & Nav** | Opaque non-sticky header; static sidebar without collapse toggle; no floating active indicator; cramped open-job truncation. | Translucent sticky top bar with subtle scroll border/shadow shift, crisp breadcrumbs, refined `Ctrl K` search affordance, collapsible desktop sidebar with persisted state, animated `layoutId` floating active indicator, open-job status dots + candidate count pills, quick theme switch, and refined Account footer. |
| **Dashboard (`/`, `/jobs/[id]`)** | Generic pastel-colored KPI icon boxes; pipeline legend cells crowd numbers next to adjacent dots (`2` touching `Reviewing`); flat Getting Started banner; mobile review subtitles truncate aggressively. | Executive hairline-divided KPI band with calm neutral/teal emphasis, animated tabular counters, real percentage context; segmented Hiring Pipeline with subtle gaps, interactive hover tooltips, and cleanly aligned legend cards; refined Review Queue & Upcoming Interviews; upgraded Getting Started state with original layered résumé graphic. |
| **Jobs & Job Form** | Sparse uniform cards; uncapitalized `full-time` label; plain stacked form lacking live match-weight transparency. | Elevated job cards with status pills, candidate/shortlist/interview metrics, clean metadata capitalization, skill chips, and subtle hover lift. Grouped job form with contextual hints, dynamic real-time match-weight preview (70/10/20 reallocation matching `analyze.ts`), focus states, and smooth disclosure panel. |
| **Upload (`/jobs/[id]/upload`)** | Plain oversized dashed button; static file list. | Signature drag-and-drop stage with magnetic drag-over response, layered document stack animation that fans open when dragging files, smooth queue item transitions, active scanning beam animation strictly tied to real `sending` state (no fake percentages), per-file retry/error polish, and clear transition CTA into ranked Candidates. |
| **Candidates & Detail** | Raw checkboxes; utilitarian filter row; monochrome teal match bars across all scores; repetitive plain evidence list; flat static score ring; plain native activity bullets. | High-density productivity table with sticky headers, custom animated checkboxes, semantic score-tier colors (restrained teal/sky/amber/neutral), animated floating compare dock, refined comparison dialog with animated top-layer entry/exit. Candidate detail gets an identity header card, precision animated SVG match score ring with radial ticks, animated breakdown bars, clear matched vs. to-verify chips, interactive evidence highlighting with expandable quotes, elevated AI résumé search spotlight, vertical timeline Activity rail, and refined Notes/Interview panels. |
| **Interviews (`/interviews`)** | Basic flat month box; raw URLs; static segmented toggle. | Desktop-calendar aesthetic with rounded hover/selection cells, sliding segmented toggle (`Upcoming` / `Past`), crisp day-grouped agenda with timeline nodes, styled meeting-link pills, expandable notes, and refined `Ready to schedule` shortlist card with avatars. |
| **Reports (`/reports`)** | Flat bars without tooltips or entrance motion; clipped `max-h-56` skill coverage scroll box; plain results table. | Animated Match Distribution column chart with interactive hover tooltips, expandable/full-height Required Skill Coverage bars with percentages, refined Results by Job table with subtle row hover, and clean Export CSV action with inline scope summary. |
| **Account (`/account`)** | Bare card with password form only. | Organized minimal settings layout with Profile summary, **Appearance** 3-state theme selector (`System`, `Light`, `Dark`) persisted without FOUC, and refined Change Password panel with clear status/error feedback. |

---

## 2. Design Principles (Original Smart Recruiter Identity)

- **Calm Precision:** Neutral architectural canvases (`#F5F6F8` light / `#101214` dark) let typography, evidence, and data lead. Teal (`#007D70` light / `#43D5B8` dark) is reserved for intent, active selection, and primary actions.
- **Operate Mode Discipline:** Fixed rem scale (`14px` base), crisp tabular numerals, high contrast (`≥ 4.5:1` AA across both themes), high legibility on tables and long résumés, restrained motion (150–450ms `cubic-bezier(0.22, 1, 0.36, 1)`).
- **Honest Intelligence:** Every chart value, percentage, processing state, and score breakdown comes strictly from live SQLite records and real server responses. Zero mock data, zero simulated progress.
- **Native Craft & Browser Surfaces:** Custom selection highlights, caret color, accent color, scrollbars, `@starting-style` top-layer dialogs with `overscroll-behavior: contain`, native `color-scheme` meta reflection, and full `prefers-reduced-motion` support.

---

## 3. Implementation Milestones

| Phase | Scope | Key Files |
|---|---|---|
| **1. Audit & Plan** | Repo survey, 15 baseline screenshots, visual audit, `UI_REDESIGN_PLAN.md`, `DESIGN_SYSTEM.md`. | `UI_REDESIGN_PLAN.md`, `DESIGN_SYSTEM.md` |
| **2. Tokens, Theme & Motion** | Tailwind v4 semantic tokens (`light-dark()` + fallbacks), FOUC-free theme meta script, ThemeProvider + toggle, centralized `motion` presets & reusable motion primitives (`LazyMotion`, `MotionConfig`). | `src/app/globals.css`, `src/app/layout.tsx`, `src/workspace/theme.tsx`, `src/workspace/motion.tsx` |
| **3. Shared Component Library** | Refined `Dialog` (with exit animation fallback & scroll containment), `Stage`, `Match`, `MatchRing`, `Avatar`, `AnimatedNumber`, `Toast`/inline feedback, `Skeleton`, `ResumeStackGraphic`. | `src/workspace/pipeline/shared.tsx`, `src/workspace/Brand.tsx`, `src/workspace/primitives.tsx` |
| **4. Shell & Navigation** | Sticky translucent header, scroll depth cue, breadcrumbs, `Ctrl K` search, collapsible desktop sidebar with persisted state, animated `layoutId` active indicator, mobile drawer dialog, JobFrame tabs with animated indicator. | `src/workspace/Shell.tsx` |
| **5. Dashboard & Jobs** | KPI strip, Hiring Pipeline with interactive tooltips & clean legend, Review Queue, Upcoming Interviews, Getting Started graphic, Jobs cards, grouped Create/Edit Job form with live criteria weight preview. | `src/workspace/insights/Dashboard.tsx`, `src/workspace/insights/GettingStarted.tsx`, `src/workspace/insights/shared.tsx`, `src/workspace/Jobs.tsx` |
| **6. Upload & Processing** | Signature drag-and-drop stage, magnetic document stack, real per-file scanning beam while uploading, queue transition animations, post-batch review CTA. | `src/workspace/pipeline/Upload.tsx` |
| **7. Candidates, Comparison & Detail** | High-density table, sticky header, animated checkboxes, floating comparison dock, refined Comparison dialog, Candidate Detail header, animated `MatchRing`, breakdown bars, interactive evidence highlighting, elevated `BatchSearch` & `EvidenceSearch`, vertical Activity rail, Notes, ContactEditor, InterviewPanel. | `src/workspace/pipeline/Candidates.tsx`, `src/workspace/pipeline/CandidateDetail.tsx`, `src/workspace/pipeline/Analysis.tsx`, `src/workspace/pipeline/ContactEditor.tsx`, `src/workspace/pipeline/InterviewPanel.tsx`, `src/workspace/BatchSearch.tsx`, `src/workspace/EvidenceSearch.tsx` |
| **8. Interviews & Reports** | Desktop-style calendar, sliding segmented toggle, timeline agenda, interactive Match Distribution chart with hover tooltips, full Skill Coverage bars, refined RoleTable. | `src/workspace/insights/Interviews.tsx`, `src/workspace/insights/Reports.tsx` |
| **9. Auth & Settings** | Split-screen Login with interactive 3D-perspective animated résumé stack, parallax & pause control; Account page with 3-state theme preference and password management. | `src/app/login/page.tsx`, `src/workspace/LoginVisual.tsx`, `src/workspace/Account.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx` |
| **10. Dark Mode, Responsive & QA** | Full verification at `320`, `375`, `430`, `768`, `1024`, `1280`, `1440`, `1920`px in both light & dark themes; `lint`, `typecheck`, `test`, `build`, `test:e2e`; after-screenshots; second refinement pass; final review. | All UI files + `test-results/ui-after-*` |

---

## 4. Non-Negotiable Contracts Preserved

- Zero changes to `src/server/**`, `src/types/**`, `src/app/api/**`, or database schema.
- All route URLs (`/`, `/login`, `/jobs`, `/jobs/create`, `/jobs/[id]/*`, `/upload-resumes`, `/candidates`, `/interviews`, `/reports`, `/account`) remain identical.
- All existing accessible names, roles, labels, and text assertions relied upon by `tests/*.spec.ts` are preserved verbatim.
