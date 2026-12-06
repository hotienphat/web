# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Recruiters, engineering leads, creative collaborators, students, and visitors exploring Hồ Tiến Phát's (Lake Fot) practical web applications, 3D WebGL craftsmanship, and contact/CV channels on desktop and mobile browsers.

## Product Purpose

Present Hồ Tiến Phát's (Lake Fot) portfolio as a calm, continuous 6-Act 3D spatial journey (`0% → 100%`) showcasing real-world student & school tools alongside interactive procedural WebGL graphics, live audio visualization, and a zero-friction CV/AI Concierge experience.

## Positioning

Combines practical offline-first utility apps built from real school needs (Trợ Lý Giám Thị AI v5.0, Kỷ Luật Online, Tạo Khung Avatar, Lab Archive) with a cohesive procedural Three.js r172 6-Act spatial experience (4-Season Bonsai + X-Ray Wireframe + local MediaPipe Hands tracking) running natively via ES Modules with zero build step.

## Operating Context

- Viewed in modern desktop and mobile browsers (with graceful fallback to Eco tier or reduced motion).
- Deployed statically across Vercel (`fotfolio.vercel.app`), GitHub Pages (`hotienphat.github.io/web/`), and optional Cloudflare Workers AI Concierge (`worker/`).
- Audio playback uses local optimized `.mp3` tracks with real-time Web Audio FFT + Dynamic Island lyrics and requires genuine user gesture activation.

## Capabilities and Constraints

- Static ES Modules (`index.html`, `style.css`, `data.js`, `js/*.js`) with CDN importmap (`three@0.172.0`, `gsap@3.12.7`, `lenis@1.1.18`); zero bundler required.
- Single fullscreen WebGL canvas (`#webgl-stage`) synchronized with Lenis smooth scroll and GSAP ScrollTrigger across 6 Acts.
- Optional Cloudflare Worker proxy (`worker/src/index.js`) using `@google/genai` (`gemini-4-hydrogen`) + `Local Concierge Engine` instant offline fallback.
- Dark/Light theme switching synchronized across DOM (View Transitions API) and Three.js scene lighting/fog/materials (`fot:themechange`).
- Local camera hand tracking (`@mediapipe/hands`) runs 100% client-side; closed fist (`extendedCount === 0`) locks current view.
- `.flac`/`.FLAC` files are strictly excluded and must never be added or referenced.

## Brand Commitments

- **Brand Name:** Hồ Tiến Phát / Lake Fot (`LF`).
- **Philosophy:** "Xây dựng công cụ web từ nhu cầu thực tế" (Building web tools from real needs).
- **Aesthetic Direction:** Botanical Spatial Craft — soft, organic, fluid, and restrained ("mềm mại, uyển chuyển", never garish or neon-flashy).
- **Real Assets Preserved:** `./assets/xoaphong.png`, `./assets/avt.jpg`, `./assets/avt.png`, `./assets/hutech.png`, `./assets/Momo.png`, `./assets/Viettin.png`, `./assets/CV_Ho_Tien_Phat_Portfolio.pdf`, `./assets/generated/project-*.jpg`, and 4 `.mp3` soundtrack tracks.

## Evidence on Hand

- Live projects: `https://giamthi.vercel.app`, `https://kyluatonline.vercel.app`, `https://hotienphat.github.io/frame/`, `https://toanflashcard.vercel.app`, `https://tienganh-ten.vercel.app`, `https://tuyentruyengdtx.vercel.app`.
- Direct CV PDF: `./assets/CV_Ho_Tien_Phat_Portfolio.pdf`.
- Contact & support: `tienfot208@gmail.com`, `https://github.com/hotienphat`, MoMo `0376178578`, VietinBank `105882966120`.
