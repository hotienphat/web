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

## 2. Visual & Theme Tokens — *Mộc & Ánh Sáng Cao Nguyên* (`BRAND.md`)
- **North Star**: Soft mist, sculpted highland stone, warm twilight ceramic, and fluid exponential motion (`cubic-bezier(0.22, 1, 0.36, 1)`) — no blinding neon glows, no bounce easings, no `gradient-text` headlines, and no decorative pulsing dots.
- **Dark Theme — *Forest Obsidian* (Default)**:
  - Canvas / Background: `#0b100d` (`--bg-primary`), `#121a15` (`--bg-secondary`)
  - Surfaces: `rgba(18, 26, 21, 0.76)` with hairline borders `rgba(157, 176, 164, 0.14)` and directional elevation shadows
  - Accents: Botanical Sage `#63b088`, Celadon Mist `#8bc4a7`, Warm Highland Amber `#cfa16e` (monogram `LF` & Act 06 Twilight warmth)
- **Light Theme — *Mist Celadon* (`html.light-theme` / `body.light-theme`)**:
  - Canvas / Background: `#f3f6f4` (`--bg-primary`), `#e7eeea` (`--bg-secondary`)
  - Accents: Deep Forest Jade `#2f7a58`, Soft Sage `#4a9372`, Warm Bronze-Amber `#a4723d`
- **Strict Rule — Zero Legacy Purple/Indigo Drift**:
  - Do NOT introduce `#a855f7`, `#8b5cf6`, `#6366f1`, `#7c3aed`, or `rgba(168, 85, 247, ...)` into CSS, inline HTML, JS particle/hand-skeleton overlays, or Three.js lights/materials.
- **WebGL Theme Sync**:
  - Toggling Dark ↔ Light via View Transitions API MUST also emit `fot:themechange` and smoothly lerp the Three.js scene background, exponential fog, `scene.environmentIntensity`, lights, terrain uniforms, and monolith glass tint.

## 3. 3D Performance, Spatial Standards & Lifecycle Rules
- **Single Fullscreen WebGL Canvas (`#webgl-stage`)**: Never spawn multiple competing WebGL contexts.
- **Unified Technical Specification Across All 6 Acts (`BRAND.md`)**:
  - `1 Three.js unit = 1 meter`, `PerspectiveCamera(45, aspect, 0.5, 220)` (portrait widens gently within `45°..58°`), `ACESFilmicToneMapping` (`exposure: 0.98` Dark / `1.02` Light).
  - Procedural studio softbox `PMREMGenerator` environment (`scene.environment`) + 3-point light rig + physical `decay: 2` on all local `PointLight`s.
  - Restrained `UnrealBloomPass` (`threshold: 0.90` Dark / `0.96` Light, `strength: 0.16–0.22`, `radius: 0.45`) and smoothed PBR material tiers (emissive intensity `<= 0.35`).
- **Draw-Call Hygiene**:
  - Merge static procedural bonsai branches via `mergeGeometries` into a single mesh (1 draw call).
  - Use `InstancedMesh` + GPU vertex wind shaders (`onBeforeCompile`) for foliage and softly textured weather particles — never run per-leaf CPU matrix rebuilds every frame.
- **Refresh-Rate Independence**: Multiply all motion, damped camera focus (`1 - Math.exp(-k * dt)`), particle velocity, and rotation updates by clamped `delta` (`Math.min(dt, 0.05)`) so 60Hz, 120Hz, and 144Hz monitors animate identically.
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
