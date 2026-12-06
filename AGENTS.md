# AGENTS.md — Lake Fot 3D Scroll Portfolio Engineering & Design Charter

## 1. Architecture & Stack Charter
- **Static Modern ES Modules**: Runs directly via `<script type="importmap">` + native ES Modules (`js/*.js`) with zero required build step, deployable seamlessly to Vercel (`fotfolio.vercel.app`), GitHub Pages (`hotienphat.github.io/web/`), and Cloudflare Workers Static Assets.
- **Core Libraries (pinned via importmap / CDN)**:
  - `three` (r170+) + `three/addons/` (`OrbitControls`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `BufferGeometryUtils`)
  - `gsap` + `ScrollTrigger` (single master `gsap.ticker` loop)
  - `lenis` (smooth inertia scroll synced to `ScrollTrigger.update`, auto-bypassed for `prefers-reduced-motion` and interactive 3D Bonsai orbit mode)
  - `@mediapipe/hands` (lazy-loaded on demand, 100% local camera processing)
- **Optional Serverless AI Concierge (`worker/`)**:
  - Cloudflare Worker using `@google/genai` (`client.interactions.create` with `gemini-4-hydrogen`), current `compatibility_date`, `observability.enabled: true` & `observability.traces.enabled: true`, secret `GEMINI_API_KEY` (never exposed client-side), plus an instant local knowledge fallback in `js/command-palette.js`.

## 2. Visual & Theme Tokens (Dark Moss Green ↔ Light Emerald)
- **Dark Moss Green (Default)**:
  - Canvas / Background: `#070c08` (`--bg-primary`), `#0c150e` (`--bg-secondary`)
  - Surfaces: `rgba(14, 25, 17, 0.72)` with crisp emerald-tinted glass borders `rgba(74, 122, 85, 0.24)`
  - Accents: Moss Green `#22c55e`, Emerald `#34d399`, Mint `#4ade80`, Olive `#84cc16`, Warm Amber `#f59e0b` (Twilight Act 06 only)
- **Light Theme (`html.light-theme` / `body.light-theme`)**:
  - Canvas / Background: `#f4faf6` / `#f8fafc`
  - Accents: Deep Emerald `#059669`, Sky Cyan `#0284c7`, Slate `#0f172a`
- **Strict Rule — Zero Legacy Purple/Indigo Drift**:
  - Do NOT introduce `#a855f7`, `#8b5cf6`, `#6366f1`, `#7c3aed`, or `rgba(168, 85, 247, ...)` into CSS, inline HTML, JS particle/hand-skeleton overlays, or Three.js lights/materials (seasonal cherry blossom pink `#ff70a6` and MoMo brand `#d82d8b` are the only approved brand/seasonal exceptions).
- **WebGL Theme Sync**:
  - Toggling Dark ↔ Light via View Transitions API MUST also emit `fot:themechange` and smoothly lerp the Three.js scene background, exponential fog, lights, terrain uniforms, and monolith glass tint.

## 3. 3D Performance & Lifecycle Rules
- **Single Fullscreen WebGL Canvas (`#webgl-stage`)**: Never spawn multiple competing WebGL contexts.
- **Draw-Call Hygiene**:
  - Merge static procedural bonsai branches via `mergeGeometries` into a single mesh (1 draw call).
  - Use `InstancedMesh` + GPU vertex wind shaders (`onBeforeCompile`) for foliage and weather particles — never run per-leaf CPU matrix rebuilds every frame.
- **Refresh-Rate Independence**: Multiply all motion, particle velocity, and rotation updates by clamped `delta` (`Math.min(dt, 0.05)`) so 60Hz, 120Hz, and 144Hz monitors animate identically.
- **Tab Visibility & Context Recovery**:
  - Pause the 3D render loop on `document.hidden` (`visibilitychange`) and handle `webglcontextlost` / `webglcontextrestored` cleanly.
- **Quality Tiers & Accessibility**:
  - Respect `prefers-reduced-motion: reduce` (disable camera inertia sweep & heavy particles).
  - Expose runtime Quality Selector (`Ultra` = Bloom + high DPR; `Balanced` = Bloom + capped DPR; `Eco` = direct render, no postprocessing, low DPR).

## 4. Scroll & Interaction Invariants
- Never lock `html, body { overflow: hidden }` or force `scroll-snap-type: y mandatory` on `.snap-container`; the 6-Act narrative relies on continuous natural/Lenis scrolling (`0% → 100%`).
- When the user activates **Free Explore Mode** or **Camera AI** on Act 05 (Bonsai Island), pause Lenis so mouse-wheel zoom controls `OrbitControls` instead of scrolling the page.
- Never attach audio-unlock listeners to `wheel` or `scroll` — only unlock `AudioContext` / `<audio>` on genuine user-activation events (`pointerdown`, `click`, `keydown`, `touchstart`).
- In MediaPipe Hand AI, a closed fist (`extendedCount === 0`) MUST hold the current camera view and return immediately without rotating or zooming.

## 5. Installed Workspace Skills (`.agents/skills/`)
Installed from 5 verified open-source repositories:
1. `CloudAI-X/threejs-skills` (`threejs-fundamentals`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-shaders`, `threejs-postprocessing`, `threejs-performance`, `threejs-animation`, `threejs-interaction`, `threejs-textures`, `threejs-loaders`, `threejs-asset-pipeline`, `threejs-react-three-fiber`)
2. `freshtechbro/claudedesignskills` (`gsap-scrolltrigger`, `threejs-webgl`, `web3d-integration-patterns`, `scroll-reveal-libraries`, `lightweight-3d-effects`, `modern-web-design`)
3. `pbakaus/impeccable` (`impeccable`)
4. `anthropics/skills` (`frontend-design`, `algorithmic-art`, `canvas-design`)
5. `vercel-labs/agent-skills` (`web-design-guidelines`, `deploy-to-vercel`, `vercel-optimize`)

## 6. Verification Checklist Before Merging
- Syntax-check every ES module (`node --check js/*.js data.js worker/src/index.js`).
- Confirm zero legacy purple/indigo hex/rgba remnants across `index.html`, `style.css`, `data.js`, `js/*.js`.
- Verify all referenced asset paths exist on disk and match real image/audio MIME headers.
- Run local HTTP server and verify all 6 Acts (`0% → 100%`), Dark↔Light theme sync, Command Palette (`Ctrl+K`), Music Drawer + Dynamic Island + FFT, CV Viewer, Lab Archive Drawer, Bonsai 4-Season + X-Ray + OrbitControls, and Donate QR/Copy in a live browser with zero console errors.
