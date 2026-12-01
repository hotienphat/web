---
name: "Lake Fot Portfolio"
description: "A dual-theme (Dark Moss Green & Light) interactive personal portfolio featuring a slide-out music drawer with Dynamic Island live lyrics, 3D WebGL seasons tree, and canvas visual effects."
colors:
  dark:
    primary:
      value: "#22c55e"
    secondary:
      value: "#34d399"
    background:
      value: "#070c08"
    surface:
      value: "rgba(14, 25, 17, 0.72)"
    textPrimary:
      value: "#f0fdf4"
    textSecondary:
      value: "#a3c4a8"
  light:
    primary:
      value: "#059669"
    secondary:
      value: "#0284c7"
    background:
      value: "#f8fafc"
    surface:
      value: "rgba(255, 255, 255, 0.88)"
    textPrimary:
      value: "#0f172a"
    textSecondary:
      value: "#334155"
typography:
  heading:
    family: "'Space Grotesk', sans-serif"
    weight: "700"
  body:
    family: "'Inter', sans-serif"
    weight: "400"
spacing:
  sectionGap: "clamp(2rem, 4.5vh, 3.5rem)"
  containerMax: "1440px"
rounded:
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  - floating-header
  - dynamic-island-lyrics-pill
  - music-dock-drawer
  - lanyard-badge
  - bento-card
  - horizontal-accordion
  - tree-3d-viewport
  - donate-card
---
# Design System

## Overview
A dual-theme, highly interactive personal portfolio that prioritizes tactile motion, music, and 3D exploration. The default **Dark Moss Green** palette pairs organic deep-forest blacks with luminous emerald/moss accents and glassmorphic surfaces; toggling switches seamlessly into a crisp **Light Theme** (`#f8fafc`) using the **Document View Transitions API** with a circular ripple `clip-path` animation expanding from the trigger button.

**Key Characteristics:**
- **Dual Theme with Ripple Transition:** Persisted in `localStorage` (`fot_theme`), with anti-FOUC inline initialization in `index.html` and circular View Transition ripple in `script.js`.
- **Immersive Ambient Backgrounds:** Animated dark gradient, soft music-reactive ambient glows (`--dynamic-glow-1`, `--dynamic-glow-2`), and desktop Canvas particles/cursor trail in Dark Mode; clean subtle radial mesh + dot grid in Light Mode.
- **Glassmorphism Surfaces:** Translucent blurred cards (`backdrop-filter`) that separate foreground content from animated backdrops.
- **The Music-First Rule:** Browsing is accompanied by a non-intrusive floating dock, slide-out playlist drawer, and a Dynamic Island live lyrics pill anchored under the top navigation bar.

## Colors
All design tokens are defined as CSS Custom Properties in `style.css` (`:root` for Dark Moss Green, `html.light-theme` / `body.light-theme` for Light Theme).

### Dark Moss Green (Default — `:root`)
- **Background:** `#070c08` (`--bg-primary`), `#0c150e` (`--bg-secondary`).
- **Surface / Glass:** `rgba(14, 25, 17, 0.72)` (`--bg-surface`), `rgba(22, 38, 26, 0.85)` (`--bg-surface-hover`), `rgba(10, 18, 12, 0.65)` (`--bg-glass`).
- **Text:** `#f0fdf4` (`--text-primary`), `#a3c4a8` (`--text-secondary`), `#56725b` (`--text-muted`).
- **Accents:** Moss Green `#22c55e` (`--accent-moss`, `--accent-primary`), Light Moss `#4ade80`, Emerald `#34d399` (`--accent-cyan`) / `#10b981`, Olive `#84cc16`.
- **Borders:** `rgba(74, 122, 85, 0.22)` (`--border-subtle`), `rgba(34, 197, 94, 0.55)` (`--border-hover`).

### Light Theme (`html.light-theme, body.light-theme`)
- **Background:** `#f8fafc` (`--bg-primary`), `#f1f5f9` (`--bg-secondary`) with soft pastel radial washes and a `28px` dot matrix.
- **Surface / Glass:** `rgba(255, 255, 255, 0.88)` (`--bg-surface`), `rgba(255, 255, 255, 0.98)` (`--bg-surface-hover`), `rgba(255, 255, 255, 0.92)` (`--bg-glass`).
- **Text:** `#0f172a` (`--text-primary`), `#334155` (`--text-secondary`), `#64748b` (`--text-muted`).
- **Accents:** Deep Emerald `#059669` (`--accent-primary`), Emerald `#10b981` (`--accent-secondary`), Sky Blue `#0284c7`, Amber `#d97706`.
- **Borders:** `rgba(15, 23, 42, 0.08)` (`--border-subtle`), `rgba(5, 150, 105, 0.45)` (`--border-hover`).

## Typography
A dual-font system loaded via Google Fonts (`index.html`):
- **Headings (`'Space Grotesk', sans-serif`):** Geometric display typeface for hero titles, section headings, brand badges, and marquee typography.
- **Body (`'Inter', sans-serif`):** High-legibility sans-serif for navigation, bio text, project descriptions, lyrics, and metadata.

## Layout
- **Container:** `--container-max: 1440px` centered layout with responsive horizontal padding.
- **Snap Sections:** 6 full-section landmarks (`#hero-section`, `#about-section`, `#shortcuts-section`, `#projects-section`, `#tree-3d-section`, `#donate-section`) with GSAP-interpolated smooth snap scrolling on desktop and natural scroll on mobile.
- **Section Spacing:** `--section-gap: clamp(2rem, 4.5vh, 3.5rem)` scaling smoothly across viewport heights.

## Elevation & Depth
- **Surfaces:** Layered `backdrop-filter` glass panels paired with subtle tinted borders (`--border-subtle`) and soft accent glow shadows (`--glow-moss`, `--glow-primary`).
- **Motion Curves:** `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)` for smooth transitions and `--ease-out-back: cubic-bezier(0.34, 1.56, 0.64, 1)` for springy UI reveals.

## Shapes
- **Cards & Drawers:** Generous rounded corners (`16px` to `24px`) for Bento cards, accordion panels, donate cards, and the slide-out music drawer.
- **Floating Pills & Controls:** Pill-shaped top navigation dock, Dynamic Island lyrics pill, season switchers, and medium-rounded (`12px`) buttons/inputs.

## Components
- **Top Navigation Dock & Dynamic Island Lyrics Pill:** Floating pill header (`#main-header`) with quick search, theme toggle, and CV download button, paired with `#navLyricsPill` directly underneath to display live synchronized lyrics and animated CSS equalizer bars.
- **Music Dock & Slide-Out Drawer:** A left-edge floating dock button (`#playerDockBtn`) with live equalizer indicator that opens a full-height glassmorphic drawer (`#playerPanel`) containing rotating album art, seek progress bar, playback/volume/lyrics controls, and an interactive tracklist.
- **Lanyard ID Badge:** Interactive hanging student ID card in the Hero section driven by pendulum spring physics, pointer drag, and mobile gyroscope orientation.
- **Bento Shortcut Cards:** 4-card modular grid (`#shortcuts-section`) with radial glow borders and hover elevation.
- **Horizontal Project Accordion:** 4 interactive project panels expanding on hover/selection.
- **3D Seasons Tree Viewport:** Interactive Three.js canvas with top toolbar (Camera AI MediaPipe Hands toggle, gesture guide modal, auto-rotate, reset) and 4-season selector pills.
- **Donate Cards:** Interactive MoMo and VietinBank cards with collapsible QR codes and one-click clipboard copy + toast feedback.

## Do's and Don'ts
- **Do** define and reference semantic CSS Custom Properties so every component adapts cleanly across both Dark Moss Green and Light themes.
- **Do** provide clear hover/focus states with moss/emerald border glows and GPU-composited transforms (`transform`, `opacity`).
- **Don't** hardcode legacy purple dark-mode colors onto components; stick to the Moss Green / Emerald palette in Dark Mode and Emerald / Slate palette in Light Mode (except brand-specific accents such as MoMo pink or seasonal 3D themes).
- **Don't** forget `prefers-reduced-motion` and mobile fallbacks for heavy animations and canvas loops.
