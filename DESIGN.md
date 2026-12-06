---
name: Lake Fot — Botanical Spatial Sanctuary
description: Calm 6-Act WebGL 3D scroll portfolio combining Forest Obsidian, Mist Celadon, and Highland Amber craft.
colors:
  botanical-sage: "#63b088"
  celadon-mist: "#8bc4a7"
  forest-jade: "#2f7a58"
  highland-amber: "#cfa16e"
  bronze-amber: "#a4723d"
  forest-obsidian: "#0b100d"
  obsidian-surface: "#121a15"
  mist-canvas: "#f3f6f4"
  mist-surface: "#e7eeea"
  pure-mist: "#ffffff"
  bone-ink: "#eef2ef"
  sage-slate: "#9db0a4"
  forest-muted: "#768a7e"
  deep-forest-ink: "#15221b"
  botanical-slate: "#475a4f"
  sakura-dust: "#e5a4ba"
  terracotta-leaf: "#cc8552"
  glacial-frost: "#8cb8cf"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Be Vietnam Pro, sans-serif"
    fontSize: "2.38rem"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Bricolage Grotesque, Be Vietnam Pro, sans-serif"
    fontSize: "1.52rem"
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: "0em"
  title:
    fontFamily: "Bricolage Grotesque, Be Vietnam Pro, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0em"
  body:
    fontFamily: "Be Vietnam Pro, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.06em"
rounded:
  sm: "8px"
  md: "14px"
  lg: "22px"
  pill: "9999px"
spacing:
  xs: "0.45rem"
  sm: "0.75rem"
  md: "1.25rem"
  lg: "1.65rem"
  xl: "2.2rem"
components:
  button-primary:
    backgroundColor: "{colors.botanical-sage}"
    textColor: "{colors.forest-obsidian}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1.05rem"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.celadon-mist}"
  button-secondary:
    backgroundColor: "{colors.obsidian-surface}"
    textColor: "{colors.bone-ink}"
    rounded: "{rounded.pill}"
    padding: "0.44rem 0.95rem"
    height: "36px"
  card-surface:
    backgroundColor: "{colors.obsidian-surface}"
    textColor: "{colors.bone-ink}"
    rounded: "{rounded.lg}"
    padding: "1.35rem"
  card-light:
    backgroundColor: "{colors.pure-mist}"
    textColor: "{colors.deep-forest-ink}"
    rounded: "{rounded.lg}"
    padding: "1.35rem"
---

# Design System: Lake Fot — Botanical Spatial Sanctuary

## Overview

**Creative North Star: "Mộc & Ánh Sáng Cao Nguyên" (Botanical Spatial Sanctuary)**

Lake Fot is a continuous 6-Act WebGL 3D scroll portfolio for Hồ Tiến Phát (`LF`), grounded in highland timber, forest mist, warm glazed stoneware, and unhurried exponential motion. Instead of high-saturation cyberpunk neon or aggressive spring overshoots, the system pairs restrained mineral neutrals with a single botanical sage voice (`<= 10%` UI fill area) and warm highland amber highlights reserved for brand identity (`LF`) and twilight storytelling (Act 06).

Every 2D overlay and 3D scene Act (`01` Portal → `02` Highland Peak → `03` Audio Constellation → `04` Project Monoliths → `05` 4-Season Bonsai → `06` Twilight Coffee) shares unified rendering math (`45°` architectural lens, procedural studio `PMREM` reflections, ACES Filmic tone mapping, physical inverse-square lighting, and exponential `1 - Math.exp(-k * dt)` smoothing).

**Key Characteristics:**
- Dark *Forest Obsidian* (`#0b100d`) and Light *Mist Celadon* (`#f3f6f4`) synchronized cleanly across DOM View Transitions and Three.js `scene.environmentIntensity`, fog, lights, and materials.
- Zero zero-offset chromatic neon glows, zero gradient heading fills, zero bounce overshoots, and zero passive hover scroll hijacks.
- Tactile frosted glass panels with hairline mineral borders (`rgba(157, 176, 164, 0.14)`), solid expressive typography, and purposeful, calm motion.

## Colors

Muted mineral neutrals anchor both canvases while Botanical Sage provides interactive focus and Highland Amber adds selective organic warmth.

### Primary
- **Botanical Sage** (`#63b088`, Dark Mode Accent): Primary CTA buttons (`Hire Me`, `Hiện QR`, active Monolith states), 3D portal satin rings, active season highlights, and audio spectrum peak.
- **Forest Jade** (`#2f7a58`, Light Mode Accent): High-contrast `>= 4.5:1` interactive fills against pure white ink in Mist Celadon mode.
- **Celadon Mist** (`#8bc4a7` Dark / `#4a9372` Light): Hover states, inline chapter tags (`.act-num`), and secondary icons.

### Secondary
- **Highland Amber** (`#cfa16e` Dark / `#a4723d` Light): Brand badge monogram (`LF`), Act 06 Twilight Coffee cup rim and bokeh steam warmth, and lanyard foil micro-highlights.

### Tertiary (Seasonal Act 05 Only)
- **Sakura Dust** (`#e5a4ba`): Bonsai Spring canopy and soft textured falling petals.
- **Terracotta Leaf** (`#cc8552`): Bonsai Autumn foliage and drifting maple particles.
- **Glacial Frost** (`#8cb8cf`): Bonsai Winter canopy frost and subtle snowfall.

### Neutral
- **Forest Obsidian** (`#0b100d`) & **Obsidian Surface** (`#121a15`): Primary 3D void canvas and frosted glass containers (`rgba(18, 26, 21, 0.76)`).
- **Mist Canvas** (`#f3f6f4`) & **Mist Surface** (`#e7eeea`): Light theme daylight mist background and secondary trays.
- **Bone Ink** (`#eef2ef`), **Sage Slate** (`#9db0a4`), **Forest Muted** (`#768a7e`): Primary, secondary, and metadata text in Dark theme.
- **Deep Forest Ink** (`#15221b`) & **Botanical Slate** (`#475a4f`): Crisp high-contrast text in Light theme.

**The Restrained Accent Rule.** Saturated botanical accents occupy at most 10% of the visual field; navigation chrome, card backgrounds, and typographic headings rest on Forest Obsidian or Mist Celadon neutrals. Never introduce purple/indigo hues (`#a855f7`, `#8b5cf6`, `#6366f1`, `#7c3aed`).

## Typography

**Display Font:** `Bricolage Grotesque`, with fallback `'Be Vietnam Pro', sans-serif`
**Body Font:** `Be Vietnam Pro`, with fallback `system-ui, sans-serif`
**Label/Mono Font:** `JetBrains Mono`, monospace

**Character:** `Bricolage Grotesque` brings organic architectural warmth to English/Vietnamese display headlines, while `Be Vietnam Pro` ensures sharp native Vietnamese diacritic legibility across cards, descriptions, and AI answers. `JetBrains Mono` stays strictly on telemetry depths (`Z +20.0m`), chapter numerals (`02`–`06`), and keyboard badges.

### Hierarchy
- **Display** (`700`, `clamp(1.7rem, 3.4vw, 2.38rem)`, `1.18`): Act section titles and hero centerpiece headline in solid `#eef2ef` or `#15221b`.
- **Headline** (`700`, `clamp(1.18rem, 1.9vw, 1.52rem)`, `1.22`): Active project title in Monolith Spotlight and modal titles.
- **Title** (`700`, `1.15rem`, `1.25`): Bento group headers and Donate cards.
- **Body** (`400–500`, `0.88rem–0.98rem`, `1.58–1.60`): Descriptions, highlights, and narrative subtitles.
- **Label** (`600–700`, `>= 11px / 0.6875rem`, `0.04em–0.08em`): Inline `.act-num` pills, telemetry readouts, Lanyard card badges, and tech tags.

**The Readability Floor Rule.** Every functional interactive control, readout, and metadata badge uses a hard minimum of `11px` (`0.6875rem`). Headings are always solid ink—never `background-clip: text` gradients.

## Layout

Single continuous vertical scroll journey (`0% -> 100%`) mapped piecewise-linearly via DOM-calibrated `sectionKnots` so each Act header aligns cleanly with Three.js camera rail checkpoints across desktop (`> 960px`), compact laptop height (`max-height: 820px`), tablet (`900px`), and mobile (`390px`).
- Desktop Act 04 (`#projects-section`) pins safely only when natural height clears viewport bounds, uses intentional click/scroll slicing with `0.06` slice hysteresis, and stabilizes `.monolith-spotlight-card` (`min-height: 495px`) to prevent mid-pin ResizeObserver reflow.
- Desktop Act 05 clears a central open frame (`.bonsai-viewport-frame`) with floating top/bottom toolbars and auto-pauses Lenis in Interactive Orbit or Camera AI modes.

## Elevation & Depth

Surfaces layer cleanly through translucent atmospheric frost (`backdrop-filter: blur(18px–22px)`), hairline `1px` mineral borders, and neutral soft directional drop shadows. In WebGL, depth arises from ACES Filmic roll-off, procedural studio `PMREM` reflections, and exponential distance fog rather than additive neon glow.

### Shadow Vocabulary
- **Floating Chrome** (`box-shadow: 0 14px 34px rgba(0, 0, 0, 0.38)`): Floating header dock, Dynamic Island lyrics pill, and telemetry rail.
- **Surface Card** (`box-shadow: 0 22px 52px rgba(0, 0, 0, 0.4)`): Spotlight card, modals, and drawers.
- **Tactile Interactive Hover** (`box-shadow: 0 10px 24px rgba(0, 0, 0, 0.28)`): Subtle lift on CTA buttons and project selectors.

**The Zero Neon Halo Rule.** Never apply zero-offset chromatic `box-shadow` or `text-shadow` glows (`0 0 24px #22c55e`) to UI containers or indicators.

## Shapes

Architectural rounded pills (`9999px`) anchor primary navigation chrome, action buttons, status indicators, and season switchers, contrasting cleanly against measured `17px–22px` card radii and flat woven ID lanyard strap geometry (`border-radius: 0`). Hairline dividers (`2px` gradient fading cleanly to transparent at both ends) separate headers from grid surfaces.

## Components

### Buttons
- **Shape:** Full pill (`9999px`) for primary/utility actions; `12px–14px` rounded rectangles for pill links and Lab Archive trigger.
- **Primary:** Solid `Botanical Sage` (`#63b088`) with dark `#0b100d` ink in Dark mode (`#2f7a58` / `#ffffff` in Light mode), `padding: 0.44rem 1.05rem`, `min-height: 36px`.
- **Hover / Focus:** Transitions via `--ease-out-expo` (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle `-2px` lift, shifts fill to `#8bc4a7`, `2px solid var(--accent-primary)` focus-visible ring.
- **Secondary / Tonal:** `var(--accent-subtle)` (`rgba(99, 176, 136, 0.14)`) with `1px solid var(--border-hover)` for secondary CV actions and unified Donate Copy pills.

### Cards / Containers
- **Corner Style:** `22px` spotlight & modal shells; `18px` Bento/Info/Donate cards; `17px` Monolith list items.
- **Background:** Frosted `rgba(18, 26, 21, 0.76)` (Dark) / `rgba(255, 255, 255, 0.88)` (Light) with uniform `1px solid var(--border-subtle)` borders.
- **Internal Padding:** `0.95rem–1.65rem` generous inset breathing room; Lanyard status/edition tags carry explicit `4px 9px` padding.

### Navigation
- Centered floating glass header pill with `.brand-badge` amber `LF` mark, 6 uppercase section anchors, Spotlight trigger (`Ctrl K`), AI quick trigger, Dark/Light theme toggle, and `Hire Me` CV CTA. Collapses cleanly on mobile (`<= 900px`) with horizontally scrollable links and floating Soundtrack dock relocated cleanly to bottom-right.

### Signature Component: Paired 3D Spatial Viewport (`#webgl-stage`)
- Unified `45°` `PerspectiveCamera` (`near: 0.5`, `far: 220`), `PMREMGenerator` softbox environment map (`intensity 0.65 / 0.85`), clamped `dt <= 0.05` animation loop, restrained `UnrealBloomPass` (`threshold 0.90 / 0.96`), soft procedural petal `CanvasTexture` particles, smooth `IcosahedronGeometry(1, 1)` Bonsai foliage, and satin stoneware Twilight Coffee mug.

## Do's and Don'ts

### Do:
- **Do** use `cubic-bezier(0.22, 1, 0.36, 1)` easing and neutral dark elevation shadows across all hover/drawer/modal transitions.
- **Do** unify payment/support actions (MoMo & VietinBank QR/Copy buttons) under calm Forest Sage & tonal glass controls with restrained small icon hints.
- **Do** use frame-rate-independent damping (`1 - Math.exp(-k * dt)`) when shifting 3D Monolith focus or camera parallax.

### Don't:
- **Don't** attach passive `mouseenter` selection handlers inside pinned scroll sections (triggers erratic card jumping as the cursor rests over scrolling selectors).
- **Don't** apply `gradient-text`, `--ease-out-back` bounce curves, auto-scrolling decorative marquees, or un-textured square confetti particles.
- **Don't** unlock `AudioContext` on `wheel`/`scroll` events or touch/include `.flac`/`.FLAC` files.
