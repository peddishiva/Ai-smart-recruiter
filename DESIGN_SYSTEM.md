# Smart Recruiter Design System

> Historical design draft. The integrated dashboard uses blue accents, a left sidebar with a tablet icon rail, an expandable review queue and a seven-day agenda. See [the current styles](src/app/globals.css) and [dashboard](src/workspace/insights/Dashboard.tsx) for the implementation. Design targets below are not test results.

A calm, precision-engineered visual language built for daily, eight-hour recruiting workflows across light and dark modes.

---

## 1. Color System

All colors are exposed via semantic CSS custom properties using CSS `color-scheme: light dark` and `light-dark()`, backed by explicit `@media (prefers-color-scheme: dark)` fallbacks and Tailwind v4 `@theme inline` mappings. Every foreground/background pair is calibrated for **WCAG 2.2 AA (`≥ 4.5:1` body text, `≥ 3:1` UI components & large text)**.

### Core Surfaces & Neutrals

| Token | Light | Dark | Role |
|---|---|---|---|
| `--canvas` | `#F5F6F8` | `#101214` | Primary application background |
| `--surface` | `#FFFFFF` | `#191C20` | Primary cards, panels, reading surfaces |
| `--surface-subtle` | `#FAFAFB` | `#14171A` | Sidebar chrome, table headers, subtle insets |
| `--surface-elevated` | `#FFFFFF` | `#22262B` | Modals, floating docks, popovers, inputs in dark mode |
| `--surface-hover` | `#F2F4F7` | `#252A30` | Interactive row / control hover fill |
| `--surface-glass` | `rgba(255,255,255,0.82)` | `rgba(22,25,29,0.80)` | Translucent sticky header, floating overlays |
| `--ink` | `#15171A` | `#F5F7FA` | Primary headings, data values, body emphasis |
| `--ink-secondary` | `#4A515A` | `#C2C8D1` | Body prose, metadata values |
| `--ink-muted` | `#626973` | `#9CA4AF` | Supporting labels, captions, placeholders |
| `--border` | `#E4E7EB` | `#2B3038` | Primary hairline borders and dividers |
| `--border-strong` | `#CFD5DC` | `#3A414B` | Focused/hovered borders, secondary buttons |
| `--border-subtle` | `#ECEFF2` | `#22262D` | Table row separators, internal card hairlines |

### Brand Accent (Refined Teal)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--accent` | `#007D70` | `#43D5B8` | Primary accent, active indicators, ring strokes |
| `--accent-hover` | `#00695E` | `#5EE0C6` | Hover state for primary accent |
| `--accent-solid` | `#007568` | `#138A78` | Primary button fill (white text `≥ 4.6:1` in both themes) |
| `--accent-solid-hover` | `#006055` | `#107667` | Primary button hover fill |
| `--accent-text` | `#006A5E` | `#5EE0C6` | Links, active tab text, positive badges (`≥ 4.8:1`) |
| `--accent-soft` | `#E5F5F1` | `rgba(67,213,184,0.14)` | Active nav pill, matched chips, subtle AI tint |
| `--accent-border` | `#BFE4DA` | `rgba(67,213,184,0.28)` | Focus tints, selected rows, evidence dividers |

### Semantic Status & Pipeline Tokens

| State | Light BG / Text / Dot | Dark BG / Text / Dot |
|---|---|---|
| **New** (Info) | `#EDF5FD` / `#1D5A96` / `#2E7BC6` | `rgba(56,149,243,0.16)` / `#86C2FF` / `#4EA0F5` |
| **Reviewing** (Warning) | `#FEF6E6` / `#8A530A` / `#C97E12` | `rgba(235,168,52,0.16)` / `#F8CA74` / `#E5A93B` |
| **Shortlisted** (Accent) | `#E5F5F1` / `#00665A` / `#007D70` | `rgba(67,213,184,0.16)` / `#6AE4CB` / `#43D5B8` |
| **Interview** (Stage) | `#F2EEFC` / `#58399B` / `#7C58C9` | `rgba(155,123,238,0.18)` / `#C7B4FA` / `#9E82EE` |
| **Hired** (Success) | `#E7F6EC` / `#176037` / `#1F854B` | `rgba(46,184,114,0.16)` / `#7DE2AA` / `#3DC77E` |
| **Rejected** (Neutral) | `#F0F2F5` / `#525963` / `#848C98` | `rgba(148,158,173,0.15)` / `#B6BDC8` / `#8892A0` |
| **Error / Danger** | `#FDEEEE` / `#A11E2C` / `#C62839` | `rgba(239,91,106,0.16)` / `#FFA3AC` / `#F06A78` |

### Match Score Tiers (Restrained Semantic Scale)

- **80–100% (Strong):** `--accent` (`#007D70` / `#43D5B8`)
- **60–79% (Good):** `--score-good` (`#2B6CB0` / `#63A4E8`)
- **40–59% (Partial):** `--score-mid` (`#B7791F` / `#E6B450`)
- **0–39% (Low):** `--score-low` (`#7A828E` / `#8C95A3`)

---

## 2. Typography

- **Primary Font Stack:** `'Inter Variable', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif`
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` applied to all KPIs, scores, table numbers, timestamps, chart ticks, and calendar dates.
- **Scale:**
  - Display (Login visual headline): `36px / 1.12`, weight `650`, tracking `-0.035em`
  - Page Heading (`h1.page-title`): `28px–30px / 1.2`, weight `660`, tracking `-0.03em`
  - Section Heading (`h2.section-title`): `16px–17px / 1.35`, weight `620`, tracking `-0.02em`
  - Card Heading: `15px–16px / 1.35`, weight `620`, tracking `-0.015em`
  - Body: `14px / 1.55`, weight `420` (prose capped at `68ch`)
  - Compact / Table Label: `13px / 1.45`, weight `500`
  - Micro / Meta Label: `12px / 1.4`, weight `500` (uppercase section labels at `11px`, tracking `0.08em`)
- **Mobile Input Guard:** Inputs bump to `16px` under `640px` to prevent unwanted iOS auto-zoom.

---

## 3. Spacing, Radii & Elevation

- **Base Grid:** Strict `4px` / `8px` cadence (`4, 8, 12, 16, 20, 24, 32, 40, 48`).
- **Corner Radii:**
  - `--radius-xs`: `6px` (tags, kbd caps, checkboxes)
  - `--radius-sm`: `8px` (buttons `sm`, segmented thumbs, nav pills)
  - `--radius-md`: `10px` (inputs, buttons, calendar day cells)
  - `--radius-lg`: `14px` (panels, cards, tables)
  - `--radius-xl`: `18px` (dialogs, login graphic container, floating compare dock)
  - `--radius-full`: `9999px` (avatars, status pills, bars)
- **Elevation & Materials:**
  - `--shadow-xs`: subtle resting control lift (`0 1px 2px`)
  - `--shadow-card`: whisper-soft ambient panel depth + crisp `inset 0 1px 0` top specular highlight
  - `--shadow-hover`: gentle hover elevation transition
  - `--shadow-float`: modals, floating compare dock, chart tooltips
  - **Glass restraint:** `backdrop-filter: blur(14px) saturate(160%)` is used **only** on the sticky top bar, floating comparison dock, modal backdrop, and login glass accents—never on data tables or long reading surfaces.

---

## 4. Motion System (`src/workspace/motion.tsx`)

Powered by `motion/react` wrapped in `<LazyMotion features={domAnimation}>` + `<MotionConfig reducedMotion="user">`, paired with CSS compositor-only transitions (`transform`, `opacity`).

- **Primary Easing:** `EASE_OUT = [0.22, 1, 0.36, 1]`
- **Restrained Spring:** `SPRING_SNAPPY = { stiffness: 460, damping: 36, mass: 0.8 }`
- **Gentle Spring (Indicators / Tabs):** `SPRING_INDICATOR = { stiffness: 420, damping: 34, mass: 0.9 }`
- **Timing Tokens:**
  - Hover / color feedback: `160ms`
  - Button press scale (`0.985`): `120ms`
  - Dropdown / popover / tooltip: `180ms`
  - Dialog entrance / exit (`@starting-style` + `allow-discrete`): `260ms`
  - Card / section reveal: `320ms`–`400ms` (with subtle `24ms`–`40ms` stagger, never blocking access to content)
  - Signature graphic moments (score ring, upload scan beam, login parallax): `650ms`–`1100ms`
- **Reduced Motion:** Under `prefers-reduced-motion: reduce`, spatial transforms, ambient floats, scan beams, and parallax turn off while preserving instant state clarity and short fades. Persistent ambient animation on the login visual includes a visible keyboard-accessible pause button (WCAG 2.2.2).

---

## 5. Browser Surfaces & Accessibility

- `::selection` themed in soft translucent teal (`#AEEAD9` light / `rgba(67,213,184,0.28)` dark).
- `accent-color` and `caret-color` aligned to `--accent`.
- `scrollbar-color` themed per light/dark scheme (never animated, `auto` width preserved for hit-target accessibility).
- `:focus-visible` renders a crisp `2px` `--accent` ring with `2px` offset.
- `:user-invalid` / `:user-valid` used for field validation hints instead of eager `:invalid`.
- Native `<dialog>` top-layer modals enforce `overscroll-behavior: contain` on both `dialog:modal` and `dialog::backdrop` (`overflow: hidden`).
- Keyboard navigation preserved across sidebar, modals (`Escape`), calendar grid (arrow keys, `Home`/`End`), search (`Ctrl/Cmd + K`), and custom checkboxes.

---

## 6. Theme Persistence & FOUC Prevention

1. `<meta name="color-scheme" content="light dark">` sits in `<head>`.
2. An inline synchronous script immediately reads `localStorage.getItem('color-scheme')` inside `try/catch` and sets the meta `content` to `'light'`, `'dark'`, or `'light dark'` before first paint.
3. CSS `:root` reflects `meta[content]` via `:has()` so `light-dark()` tokens and native controls stay 100% synchronized with zero hydration mismatch and zero theme flash.
4. `ThemeProvider` handles live changes, cross-tab `storage` events, and exposes `System` / `Light` / `Dark` in **Account** plus a quick 2-state toggle in the sidebar footer.
