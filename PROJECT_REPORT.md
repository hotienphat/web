# Project Report: Tech Student CV & Web Portfolio

## 1. Project Overview
* **Author:** Hồ Tiến Phát (Lake Fot)
* **University:** HUTECH - Ho Chi Minh City University of Technology
* **Major:** Information Technology / Software Engineering
* **Live Deployment:** [GitHub Pages](https://hotienphat.github.io/web/)

This repository serves as a personal high-interactivity web portfolio supporting a tech career CV. It bridges traditional résumé presentation (with inline CV PDF viewing & download) with an interactive digital space featuring 3D WebGL graphics with client-side AI hand-gesture control (MediaPipe Hands), GSAP smooth section snap-scrolling, physics-based UI elements, and a real-time synchronized music player.

---

## 2. Technical Stack & Architecture

```
Client Browser (Zero-Build Live Site)
 ├── index.html        (Semantic HTML5 skeleton, SEO/OG meta, Bento Shortcuts grid, CV links, 3D & player markup)
 ├── style.css         (Design tokens, Dual Theme variables, Glassmorphism surfaces, responsive CSS grid)
 ├── data.js           (Structured static datasets: search/shortcut index, audio playlist, synchronized lyrics, hero taglines)
 ├── script.js         (Application core: Lanyard physics, GSAP snap scrolling, audio engine, search, View Transitions theme toggle)
 ├── tree.js           (3D WebGL experience: Three.js Bonsai Island, 4-season weather particles, MediaPipe Hands AI Camera control)
 └── Portfolio.jsx     (Standalone React + Tailwind CSS v4 + Framer Motion component kept as a framework reference)
```

### Key Libraries
* **Three.js (r128) & OrbitControls (CDN):** Powers the interactive 3D Bonsai Island and seasonal particle systems.
* **MediaPipe Hands (dynamically loaded in `tree.js`):** Enables 100% client-side webcam hand-gesture recognition to rotate, zoom, and switch seasons on the 3D tree.
* **GSAP (3.12.5, CDN):** Drives smooth interpolated section snap-scrolling and hero entrance transitions.
* **FontAwesome (6.5.1, CDN) & Google Fonts (`Space Grotesk`, `Inter`):** Iconography and typography for the live static site.
* **Reference-only Stack (`Portfolio.jsx` & `package.json`):** Tailwind CSS v4 (`input.css` → `output.css`), Framer Motion, and Lucide React are configured for the standalone React reference component and are not loaded by the live `index.html` runtime (which uses custom `style.css` directly).

---

## 3. Core Modules

| Module | Location | Description |
| :--- | :--- | :--- |
| **Hero & Lanyard Badge** | `index.html`, `script.js` (`initLanyardBadge`) | Cutout portrait with pendulum spring physics, pointer/touch drag, and mobile gyroscope tilt support. |
| **About, CV & Rotating Badge** | `index.html`, `style.css` | Personal bio, inline view/download links for `CV_Ho_Tien_Phat_Portfolio.pdf`, and a 360° rotating SVG text-path badge. |
| **Bento Shortcuts Hub & Search** | `index.html`, `data.js`, `script.js` | Four Bento shortcut cards rendered in `index.html` (`#shortcuts-section`), paired with `shortcutSections` in `data.js` to power header search autocomplete & quick navigation. |
| **Project Showcase** | `index.html`, `script.js` (`initHorizontalAccordion`) | Horizontal interactive accordion displaying 4 featured projects with responsive hover/click expansion. |
| **3D Seasons Bonsai & Camera AI** | `tree.js` (`initTreeExperience`) | 3D WebGL scene switching between Spring, Summer, Autumn, and Winter, with optional on-demand **MediaPipe Hands** webcam gesture control (palm move to rotate, hand span to zoom, 1–4 fingers to switch seasons) and PiP preview. |
| **Soundtrack & Dynamic Lyrics** | `data.js`, `script.js` (`initMusicPlayer`) | Left-edge floating Music Dock + slide-out drawer with tracklist and synchronized real-time lyrics rendered in the top Dynamic Island pill (`#navLyricsPill`). |
| **Dual Theme System** | `style.css`, `script.js` (`initThemeToggle`) | Dual theme (Dark Moss Green `#070c08` / Light `#f8fafc`) persisted in `localStorage` with a circular ripple `clip-path` View Transitions API animation. |

---

## 4. Build & Maintenance Commands

The live static site (`index.html` + `style.css` + vanilla JS) runs directly in the browser with no build step required. The npm scripts below are optional utilities for the standalone Tailwind CSS v4 reference (`input.css` / `Portfolio.jsx`) and cleanup:

```bash
# Compile and minify Tailwind CSS v4 (for Portfolio.jsx reference)
npm run build:css

# Watch for Tailwind CSS changes during development
npm run watch:css

# Clean generated outputs (output.css, script.obfuscated.js) safely across platforms
npm run clean
```

---

## 5. Academic & Design Documentation
* **Full Architecture & Reproduction Guide (Vietnamese):** [HUONG_DAN_TAI_HIEN_DO_AN_PORTFOLIO.md](./HUONG_DAN_TAI_HIEN_DO_AN_PORTFOLIO.md)
* **Product Specification:** [PRODUCT.md](./PRODUCT.md)
* **Design System & Tokens:** [DESIGN.md](./DESIGN.md)
