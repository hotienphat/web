import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { projectsData } from "../data.js";

const SEASON_PALETTES = {
    spring: [0xff9ebb, 0xff70a6, 0xffb7c5, 0xfce7f3, 0xf472b6],
    summer: [0x22c55e, 0x10b981, 0x34d399, 0x4ade80, 0x059669],
    autumn: [0xf59e0b, 0xf97316, 0xd97706, 0xef4444, 0xb45309],
    winter: [0x38bdf8, 0x0ea5e9, 0x7dd3fc, 0xe0f2fe, 0xf8fafc]
};

const SEASON_LIGHTS = {
    spring: { canopy: 0xff70a6, ring: 0xff8fab, crystal: 0xffb7c5 },
    summer: { canopy: 0x22c55e, ring: 0x34d399, crystal: 0x4ade80 },
    autumn: { canopy: 0xf59e0b, ring: 0xf97316, crystal: 0xfbbf24 },
    winter: { canopy: 0x38bdf8, ring: 0x7dd3fc, crystal: 0xbae6fd }
};

const BONSAI_ORIGIN = new THREE.Vector3(0, 0, -142);
const BONSAI_TARGET = new THREE.Vector3(0, 7.6, -142);
const BONSAI_ORBIT_DEFAULT = new THREE.Vector3(0, 14.0, -104);

function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function createSoftParticleTexture() {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.32, "rgba(255, 255, 255, 0.72)");
    grad.addColorStop(0.68, "rgba(255, 255, 255, 0.16)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function createWorld3D(canvasId = "webgl-stage", options = {}) {
    const canvas = document.getElementById(canvasId);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobileInit = window.innerWidth <= 900;

    if (!canvas) {
        return createNoopWorld();
    }

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: false,
            powerPreference: "high-performance"
        });
    } catch (err) {
        console.warn("[World3D] WebGL initialization unavailable:", err);
        document.body.classList.add("no-webgl");
        return createNoopWorld();
    }

    let isSoftwareGpu = false;
    try {
        const gl = renderer.getContext();
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const gpuName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "") : "";
        isSoftwareGpu = /swiftshader|llvmpipe|software|basic render/i.test(gpuName);
    } catch (_) {}

    let currentQuality = reducedMotion || isMobileInit || isSoftwareGpu ? "eco" : "balanced";
    let baseBloomStrength = currentQuality === "ultra" ? 0.44 : 0.30;
    let isContextLost = false;
    let isLightTheme = document.documentElement.classList.contains("light-theme");
    let themeBlend = isLightTheme ? 1 : 0;
    let lastAppliedThemeBlend = -1;
    let lastBlendingIsLight = isLightTheme;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isLightTheme ? 1.0 : 1.08;
    renderer.shadowMap.enabled = currentQuality === "ultra";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const darkBgColor = new THREE.Color(0x070c08);
    const lightBgColor = new THREE.Color(0xeaf5ee);
    const currentBgColor = isLightTheme ? lightBgColor.clone() : darkBgColor.clone();
    scene.background = currentBgColor;
    scene.fog = new THREE.FogExp2(currentBgColor.getHex(), isLightTheme ? 0.0066 : 0.0096);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(1, window.innerHeight), 0.2, 320);
    camera.position.set(0, 3.3, 21.8);

    function updateCameraProjection() {
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        camera.aspect = aspect;
        // Gently widen FOV on narrow portrait mobile viewports so horizontal 3D centerpieces stay framed
        camera.fov = aspect < 0.9 ? THREE.MathUtils.clamp(48 / Math.pow(aspect, 0.34), 48, 64) : 48;
        camera.updateProjectionMatrix();
    }
    updateCameraProjection();

    // Lazy Post-processing (allocated only for Ultra / Balanced; Eco renders directly with zero bloom overhead)
    let composer = null;
    let renderPass = null;
    let bloomPass = null;
    let outputPass = null;
    let isDisposed = false;

    function disposeComposer() {
        if (bloomPass) {
            try {
                bloomPass.dispose?.();
            } catch (_) {}
            bloomPass = null;
        }
        if (outputPass) {
            try {
                outputPass.dispose?.();
            } catch (_) {}
            outputPass = null;
        }
        if (renderPass) {
            try {
                renderPass.dispose?.();
            } catch (_) {}
            renderPass = null;
        }
        if (composer) {
            try {
                composer.dispose?.();
            } catch (_) {}
            composer = null;
        }
    }

    function ensureComposer() {
        if (composer) return;
        composer = new EffectComposer(renderer);
        renderPass = new RenderPass(scene, camera);
        composer.addPass(renderPass);
        bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            baseBloomStrength,
            0.4,
            0.76
        );
        composer.addPass(bloomPass);
        outputPass = new OutputPass();
        composer.addPass(outputPass);
    }

    function applyQualitySettings(tier) {
        if (isDisposed) return;
        currentQuality = tier;
        baseBloomStrength = tier === "ultra" ? 0.44 : 0.30;
        if (isContextLost) return;
        const maxDpr = tier === "ultra" ? 2.0 : tier === "balanced" ? 1.5 : isSoftwareGpu ? 0.65 : 1.0;
        const dpr = isSoftwareGpu && tier === "eco" ? 0.65 : Math.min(window.devicePixelRatio || 1, maxDpr);
        renderer.setPixelRatio(dpr);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.shadowMap.enabled = tier === "ultra";

        if (tier === "eco") {
            disposeComposer();
        } else {
            ensureComposer();
            composer.setPixelRatio(tier === "ultra" ? dpr : Math.min(dpr, 1.0));
            composer.setSize(window.innerWidth, window.innerHeight);
            bloomPass.radius = tier === "ultra" ? 0.44 : 0.38;
            bloomPass.threshold = THREE.MathUtils.lerp(0.76, 0.96, themeBlend);
            bloomPass.strength = baseBloomStrength * THREE.MathUtils.lerp(1.0, 0.22, themeBlend);
        }
    }
    applyQualitySettings(currentQuality);

    // -------------------------------------------------------------------------
    // Global Lighting (Zero legacy purple — pure Dark Moss <-> Light Emerald)
    // -------------------------------------------------------------------------
    const hemiSkyDark = new THREE.Color(0xbef5d0);
    const hemiSkyLight = new THREE.Color(0xffffff);
    const hemiGroundDark = new THREE.Color(0x0a1c11);
    const hemiGroundLight = new THREE.Color(0xb8dec7);
    const keyDarkColor = new THREE.Color(0xe9fff1);
    const keyLightColor = new THREE.Color(0xfffef8);
    const rimDarkColor = new THREE.Color(0x34d399);
    const rimLightColor = new THREE.Color(0x059669);

    const hemiLight = new THREE.HemisphereLight(
        isLightTheme ? hemiSkyLight.getHex() : hemiSkyDark.getHex(),
        isLightTheme ? hemiGroundLight.getHex() : hemiGroundDark.getHex(),
        isLightTheme ? 1.38 : 0.76
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
        isLightTheme ? keyLightColor.getHex() : keyDarkColor.getHex(),
        isLightTheme ? 1.52 : 1.25
    );
    keyLight.position.set(18, 32, 24);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
        isLightTheme ? rimLightColor.getHex() : rimDarkColor.getHex(),
        isLightTheme ? 0.52 : 0.85
    );
    rimLight.position.set(-20, 14, -22);
    scene.add(rimLight);

    // -------------------------------------------------------------------------
    // Paired Keyframed Camera Rail (Exact phase-lock with actsConfig 0.0 -> 1.0)
    // Eliminates arc-length drift, mesh clipping, and Bonsai fly-past!
    // -------------------------------------------------------------------------
    const RAIL_KEYFRAMES = [
        // Act 01: Hero Portal (0.00 -> 0.16) — outer portal ring clears header cleanly
        { p: 0.00,  cam: new THREE.Vector3(0.0, 3.3, 21.8),     look: new THREE.Vector3(0.0, 2.55, 1.0) },
        { p: 0.075, cam: new THREE.Vector3(0.15, 2.9, 11.2),    look: new THREE.Vector3(0.0, 2.55, -4.8) },
        { p: 0.12,  cam: new THREE.Vector3(0.0, 2.8, -6.5),     look: new THREE.Vector3(-2.8, 3.2, -25.5) },
        // Act 02: Lâm Đồng Highland Crystal Peak (0.16 -> 0.32) — arrives cleanly at p=0.16, clearance > 11.5m
        { p: 0.16,  cam: new THREE.Vector3(-10.8, 5.6, -13.5),  look: new THREE.Vector3(-2.8, 3.2, -25.5) },
        { p: 0.24,  cam: new THREE.Vector3(-14.2, 5.3, -24.0),  look: new THREE.Vector3(-2.8, 3.2, -25.5) },
        { p: 0.285, cam: new THREE.Vector3(-4.5, 4.7, -38.5),   look: new THREE.Vector3(-1.6, 3.2, -56.0) },
        // Act 03: Audio Constellation FFT (0.32 -> 0.48) — arrives cleanly at p=0.32, clearance > 13.8m
        { p: 0.325, cam: new THREE.Vector3(9.2, 4.6, -42.5),    look: new THREE.Vector3(-1.6, 3.2, -56.0) },
        { p: 0.415, cam: new THREE.Vector3(12.8, 4.3, -55.0),   look: new THREE.Vector3(-1.6, 3.2, -56.0) },
        { p: 0.45,  cam: new THREE.Vector3(4.5, 4.2, -65.5),    look: new THREE.Vector3(-2.0, 3.2, -92.5) },
        // Act 04: 3D Project Monoliths Panoramic Arc (0.48 -> 0.70) — arrives cleanly at p=0.48
        { p: 0.48,  cam: new THREE.Vector3(-4.8, 4.2, -71.5),   look: new THREE.Vector3(-3.4, 3.2, -93.5) },
        { p: 0.535, cam: new THREE.Vector3(-1.5, 4.0, -72.5),   look: new THREE.Vector3(-1.1, 3.2, -94.8) },
        { p: 0.59,  cam: new THREE.Vector3(1.9, 4.0, -72.5),    look: new THREE.Vector3(1.4, 3.2, -94.8) },
        { p: 0.64,  cam: new THREE.Vector3(4.8, 4.4, -71.8),    look: new THREE.Vector3(3.4, 3.2, -93.5) },
        // Smooth elevated glide over Act 04 Monoliths as Act 04 scrolls out (0.64 -> 0.70)
        { p: 0.675, cam: new THREE.Vector3(0.8, 12.2, -93.0),   look: new THREE.Vector3(0.0, 7.6, -142.0) },
        // Act 05: 4-Season Bonsai Island Showcase Arc (0.70 -> 0.88) — full island + crown framed inside viewport!
        { p: 0.70,  cam: new THREE.Vector3(-5.8, 13.6, -104.5), look: new THREE.Vector3(0.0, 7.6, -142.0) },
        { p: 0.765, cam: new THREE.Vector3(0.0, 14.0, -104.0),  look: new THREE.Vector3(0.0, 7.6, -142.0) },
        { p: 0.825, cam: new THREE.Vector3(6.5, 13.4, -105.0),  look: new THREE.Vector3(0.0, 7.6, -142.0) },
        // Graceful orbit around right flank of Bonsai Island as Act 06 rises into view (> 21m clear of crystals)
        { p: 0.858, cam: new THREE.Vector3(21.5, 9.4, -142.0),  look: new THREE.Vector3(-1.5, 4.2, -174.0) },
        // Act 06: Twilight Coffee Horizon (0.88 -> 1.00) — frames cup visibly in upper-left open sky!
        { p: 0.885, cam: new THREE.Vector3(5.0, 4.9, -170.5),   look: new THREE.Vector3(-1.2, 2.0, -188.0) },
        { p: 1.00,  cam: new THREE.Vector3(-0.4, 4.2, -170.5),  look: new THREE.Vector3(-0.2, 1.5, -188.0) }
    ];

    const cameraPath = new THREE.CatmullRomCurve3(
        RAIL_KEYFRAMES.map((k) => k.cam),
        false,
        "centripetal"
    );

    // Precompute C1 Hermite tangents for lookAtPath (zero tangent on held centerpieces -> zero overshoot!)
    const lookTangents = RAIL_KEYFRAMES.map((kf, i, arr) => {
        if (i === 0 || i === arr.length - 1) return new THREE.Vector3(0, 0, 0);
        const prev = arr[i - 1].look;
        const next = arr[i + 1].look;
        if (kf.look.distanceToSquared(prev) < 0.001 || kf.look.distanceToSquared(next) < 0.001) {
            return new THREE.Vector3(0, 0, 0);
        }
        return new THREE.Vector3().subVectors(next, prev).multiplyScalar(0.35);
    });

    function sampleRailAt(tClamped, outCam, outLook) {
        const lastIdx = RAIL_KEYFRAMES.length - 1;
        let segIdx = 0;
        for (let i = 0; i < lastIdx; i++) {
            if (tClamped >= RAIL_KEYFRAMES[i].p && tClamped <= RAIL_KEYFRAMES[i + 1].p) {
                segIdx = i;
                break;
            }
            if (tClamped > RAIL_KEYFRAMES[i + 1].p) segIdx = i;
        }
        const k0 = RAIL_KEYFRAMES[segIdx];
        const k1 = RAIL_KEYFRAMES[Math.min(lastIdx, segIdx + 1)];
        const span = Math.max(1e-5, k1.p - k0.p);
        const s = THREE.MathUtils.clamp((tClamped - k0.p) / span, 0, 1);

        // Camera position via centripetal Catmull-Rom at exact phase-locked parameter u
        const u = (segIdx + s) / lastIdx;
        cameraPath.getPoint(u, outCam);

        // LookAt target via monotone C1 cubic Hermite (locks rock-solid on Bonsai & Peak centerpieces)
        const s2 = s * s;
        const s3 = s2 * s;
        const h00 = 2 * s3 - 3 * s2 + 1;
        const h10 = s3 - 2 * s2 + s;
        const h01 = -2 * s3 + 3 * s2;
        const h11 = s3 - s2;
        const m0 = lookTangents[segIdx];
        const m1 = lookTangents[Math.min(lastIdx, segIdx + 1)];

        outLook.set(
            h00 * k0.look.x + h10 * m0.x + h01 * k1.look.x + h11 * m1.x,
            h00 * k0.look.y + h10 * m0.y + h01 * k1.look.y + h11 * m1.y,
            h00 * k0.look.z + h10 * m0.z + h01 * k1.look.z + h11 * m1.z
        );
    }

    // -------------------------------------------------------------------------
    // Global Corridor Depth Stardust (soft radial bokeh spanning z = +24 to -212)
    // -------------------------------------------------------------------------
    const dustCount = isMobileInit ? 400 : 760;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const dustRand = seededRandom(202605);
    const cEmerald = new THREE.Color(0x22c55e);
    const cMint = new THREE.Color(0x4ade80);
    const cTeal = new THREE.Color(0x34d399);
    const cAmber = new THREE.Color(0xf59e0b);

    for (let i = 0; i < dustCount; i++) {
        const z = 24 - dustRand() * 236;
        const spread = 24 + dustRand() * 24;
        const angle = dustRand() * Math.PI * 2;
        dustPos[i * 3] = Math.cos(angle) * spread * (0.28 + dustRand() * 0.72);
        dustPos[i * 3 + 1] = (dustRand() - 0.22) * 26;
        dustPos[i * 3 + 2] = z;

        const pick = z < -165 ? cAmber : dustRand() > 0.55 ? cEmerald : dustRand() > 0.4 ? cTeal : cMint;
        dustColors[i * 3] = pick.r;
        dustColors[i * 3 + 1] = pick.g;
        dustColors[i * 3 + 2] = pick.b;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("color", new THREE.BufferAttribute(dustColors, 3));

    const softParticleTex = createSoftParticleTexture();
    const dustDarkTint = new THREE.Color(0xffffff);
    const dustLightTint = new THREE.Color(0x10b981);

    const dustMat = new THREE.PointsMaterial({
        size: isLightTheme ? 0.32 : 0.42,
        map: softParticleTex || undefined,
        alphaTest: 0.01,
        color: isLightTheme ? dustLightTint.getHex() : dustDarkTint.getHex(),
        vertexColors: true,
        transparent: true,
        opacity: isLightTheme ? 0.26 : 0.78,
        depthWrite: false,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    const dustField = new THREE.Points(dustGeo, dustMat);
    scene.add(dustField);

    // =========================================================================
    // ACT 01: HERO PORTAL (z = +16 -> -6)
    // =========================================================================
    const act1Group = new THREE.Group();
    scene.add(act1Group);

    const terrainUniforms = {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uIsLight: { value: themeBlend },
        uColorDark: { value: new THREE.Color(0x0b2114) },
        uColorLineDark: { value: new THREE.Color(0x22c55e) },
        uColorLight: { value: new THREE.Color(0xd1ebd9) },
        uColorLineLight: { value: new THREE.Color(0x047857) }
    };

    const terrainGeo = new THREE.PlaneGeometry(84, 54, 48, 32);
    terrainGeo.rotateX(-Math.PI / 2);
    const terrainMat = new THREE.ShaderMaterial({
        uniforms: terrainUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
            uniform float uTime;
            uniform float uBass;
            varying vec2 vUv;
            varying float vElev;
            void main() {
                vUv = uv;
                vec3 pos = position;
                float wave1 = sin(pos.x * 0.16 + uTime * 0.9) * cos(pos.z * 0.14 + uTime * 0.7);
                float wave2 = sin(pos.x * 0.32 - uTime * 1.1) * 0.4;
                float distCenter = length(pos.xz * vec2(0.055, 0.065));
                float valley = smoothstep(0.18, 1.35, distCenter);
                float elev = (wave1 * 1.45 + wave2) * (0.45 + valley * 1.15) * (1.0 + uBass * 0.65);
                pos.y += elev;
                vElev = elev;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uIsLight;
            uniform vec3 uColorDark;
            uniform vec3 uColorLineDark;
            uniform vec3 uColorLight;
            uniform vec3 uColorLineLight;
            varying vec2 vUv;
            varying float vElev;
            void main() {
                vec2 gridUv = vUv * vec2(34.0, 22.0);
                vec2 grid = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
                float line = 1.0 - min(min(grid.x, grid.y), 1.0);
                float edgeFade = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x))
                               * smoothstep(0.0, 0.2, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
                vec3 baseCol = mix(uColorDark, uColorLight, uIsLight);
                vec3 lineCol = mix(uColorLineDark, uColorLineLight, uIsLight);
                float peakBoost = smoothstep(-0.5, 1.8, vElev);
                vec3 col = mix(baseCol, lineCol, line * (0.46 + peakBoost * 0.48));
                float alpha = edgeFade * mix(0.16 + line * 0.56, 0.12 + line * 0.62, uIsLight);
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
    const heroTerrain = new THREE.Mesh(terrainGeo, terrainMat);
    heroTerrain.position.set(0, -1.8, 3);
    act1Group.add(heroTerrain);

    // 3 Concentric Floating Portal Rings (sized & centered to clear top header cleanly!)
    const portalRings = [];
    const portalSpecs = [
        { z: 6.5, r: 4.55, tube: 0.058, colorDark: 0x22c55e, colorLight: 0x059669, speed: 0.28 },
        { z: 1.0, r: 3.65, tube: 0.050, colorDark: 0x34d399, colorLight: 0x047857, speed: -0.34 },
        { z: -4.8, r: 2.85, tube: 0.044, colorDark: 0x4ade80, colorLight: 0x0f766e, speed: 0.42 }
    ];
    portalSpecs.forEach((spec, idx) => {
        const ringGroup = new THREE.Group();
        ringGroup.position.set(0, 2.55, spec.z);

        const torusMat = new THREE.MeshStandardMaterial({
            color: spec.colorDark,
            emissive: spec.colorDark,
            emissiveIntensity: 0.95,
            roughness: 0.22,
            metalness: 0.68
        });
        const torus = new THREE.Mesh(new THREE.TorusGeometry(spec.r, spec.tube, 12, 64), torusMat);
        ringGroup.add(torus);

        const haloMat = new THREE.MeshBasicMaterial({
            color: spec.colorDark,
            transparent: true,
            opacity: 0.34
        });
        const halo = new THREE.Mesh(new THREE.TorusGeometry(spec.r + 0.42, 0.018, 8, 64), haloMat);
        ringGroup.add(halo);

        const beaconGeo = new THREE.OctahedronGeometry(0.16, 0);
        const beaconMat = new THREE.MeshStandardMaterial({
            color: 0x86efac,
            emissive: spec.colorDark,
            emissiveIntensity: 1.15,
            roughness: 0.18,
            metalness: 0.82
        });
        for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + idx * 0.5;
            const b = new THREE.Mesh(beaconGeo, beaconMat);
            b.position.set(Math.cos(a) * spec.r, Math.sin(a) * spec.r, 0);
            ringGroup.add(b);
        }

        ringGroup.userData = {
            speed: spec.speed,
            baseR: spec.r,
            torusMat,
            haloMat,
            beaconMat,
            cDark: new THREE.Color(spec.colorDark),
            cLight: new THREE.Color(spec.colorLight)
        };
        act1Group.add(ringGroup);
        portalRings.push(ringGroup);
    });

    // =========================================================================
    // ACT 02: LÂM ĐỒNG HIGHLAND CRYSTAL PEAK (center: -2.8, -0.4, -25.5)
    // =========================================================================
    const act2Group = new THREE.Group();
    act2Group.position.set(-2.8, -0.4, -25.5);
    scene.add(act2Group);

    const peakGeo = new THREE.ConeGeometry(7.2, 8.6, 12, 8, false);
    const pAttr = peakGeo.attributes.position;
    const peakRand = seededRandom(7702);
    for (let i = 0; i < pAttr.count; i++) {
        const vx = pAttr.getX(i);
        const vy = pAttr.getY(i);
        const vz = pAttr.getZ(i);
        if (vy < 4.1) {
            const angle = Math.atan2(vz, vx);
            const ridge = Math.sin(angle * 4.0) * 0.55 + Math.cos(angle * 3.0 + vy * 0.5) * 0.42;
            const factor = (1.0 - (vy + 4.3) / 9.0) * 0.85;
            const jitter = (peakRand() - 0.5) * 0.35;
            pAttr.setX(i, vx + Math.cos(angle) * (ridge + jitter) * factor);
            pAttr.setZ(i, vz + Math.sin(angle) * (ridge + jitter) * factor);
        }
    }
    peakGeo.computeVertexNormals();

    const peakSolidDark = new THREE.Color(0x0d2b1a);
    const peakSolidLight = new THREE.Color(0x9be2bf);
    const peakEmissiveDark = new THREE.Color(0x0a381e);
    const peakEmissiveLight = new THREE.Color(0x6ee7b7);
    const peakWireDark = new THREE.Color(0x34d399);
    const peakWireLight = new THREE.Color(0x059669);

    const peakSolidMat = new THREE.MeshStandardMaterial({
        color: peakSolidDark.getHex(),
        emissive: peakEmissiveDark.getHex(),
        emissiveIntensity: 0.46,
        roughness: 0.36,
        metalness: 0.48,
        flatShading: true
    });
    const peakMesh = new THREE.Mesh(peakGeo, peakSolidMat);
    peakMesh.position.y = 3.2;
    act2Group.add(peakMesh);

    const peakWireMat = new THREE.LineBasicMaterial({
        color: peakWireDark.getHex(),
        transparent: true,
        opacity: 0.72
    });
    const peakWire = new THREE.LineSegments(new THREE.EdgesGeometry(peakGeo, 14), peakWireMat);
    peakWire.position.copy(peakMesh.position);
    act2Group.add(peakWire);

    const spireGeo = new THREE.ConeGeometry(2.6, 4.4, 7, 2);
    const spire1 = new THREE.Mesh(spireGeo, peakSolidMat);
    spire1.position.set(-5.2, 1.4, 2.4);
    const spire2 = new THREE.Mesh(spireGeo, peakSolidMat);
    spire2.scale.set(0.8, 0.72, 0.8);
    spire2.position.set(4.8, 1.0, -1.8);
    act2Group.add(spire1, spire2);

    // 4 Orbiting Skill Rings
    const skillOrbitRings = [];
    const orbitColorsDark = [0x22c55e, 0x34d399, 0x4ade80, 0x84cc16];
    const orbitColorsLight = [0x047857, 0x059669, 0x0f766e, 0x4d7c0f];
    for (let i = 0; i < 4; i++) {
        const orbitGrp = new THREE.Group();
        orbitGrp.position.y = 2.6 + i * 0.8;
        orbitGrp.rotation.x = 0.45 + i * 0.22;
        orbitGrp.rotation.z = (i % 2 === 0 ? 1 : -1) * (0.28 + i * 0.08);

        const r = 6.2 + i * 1.15;
        const ringM = new THREE.MeshBasicMaterial({
            color: orbitColorsDark[i],
            transparent: true,
            opacity: 0.55
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 8, 72), ringM);
        ring.rotation.x = Math.PI / 2;
        orbitGrp.add(ring);

        const satMat = new THREE.MeshStandardMaterial({
            color: 0xdcfce7,
            emissive: orbitColorsDark[i],
            emissiveIntensity: 1.25,
            roughness: 0.2,
            metalness: 0.78
        });
        const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), satMat);
        sat.position.set(r, 0, 0);
        orbitGrp.add(sat);

        orbitGrp.userData = {
            baseY: 2.2 + i * 0.65,
            speed: (i % 2 === 0 ? 0.35 : -0.42) * (1 + i * 0.12),
            ringMat: ringM,
            satMat,
            cDark: new THREE.Color(orbitColorsDark[i]),
            cLight: new THREE.Color(orbitColorsLight[i])
        };
        act2Group.add(orbitGrp);
        skillOrbitRings.push(orbitGrp);
    }

    const peakLight = new THREE.PointLight(0x22c55e, 2.6, 30, 1.6);
    peakLight.position.set(0, 7.2, 2);
    act2Group.add(peakLight);

    // =========================================================================
    // ACT 03: AUDIO CONSTELLATION FFT (center: -1.6, 3.2, -56)
    // =========================================================================
    const act3Group = new THREE.Group();
    act3Group.position.set(-1.6, 3.2, -56);
    scene.add(act3Group);

    const coreDarkCol = new THREE.Color(0x0e3b24);
    const coreLightCol = new THREE.Color(0x059669);
    const coreEmissiveDark = new THREE.Color(0x22c55e);
    const coreEmissiveLight = new THREE.Color(0x047857);

    const coreGeo = new THREE.IcosahedronGeometry(1.75, 1);
    const coreMat = new THREE.MeshStandardMaterial({
        color: coreDarkCol.getHex(),
        emissive: coreEmissiveDark.getHex(),
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.68,
        flatShading: true
    });
    const audioCore = new THREE.Mesh(coreGeo, coreMat);
    act3Group.add(audioCore);

    const audioCoreWireMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        wireframe: true,
        transparent: true,
        opacity: 0.45
    });
    const audioCoreWire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15, 1), audioCoreWireMat);
    act3Group.add(audioCoreWire);

    const nodeCount = 44;
    const nodePositions = [];
    const nodeRand = seededRandom(8803);
    for (let i = 0; i < nodeCount; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / nodeCount);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const rad = 4.6 + nodeRand() * 4.4;
        nodePositions.push(
            new THREE.Vector3(
                rad * Math.sin(phi) * Math.cos(theta),
                rad * Math.cos(phi) * 0.78,
                rad * Math.sin(phi) * Math.sin(theta)
            )
        );
    }

    const nodeMatDarkCol = new THREE.Color(0x86efac);
    const nodeMatLightCol = new THREE.Color(0x047857);
    const nodeMat = new THREE.MeshStandardMaterial({
        color: nodeMatDarkCol.getHex(),
        emissive: 0x22c55e,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.74
    });
    const nodeMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.24, 0), nodeMat, nodeCount);
    const nodeDummy = new THREE.Object3D();
    for (let i = 0; i < nodeCount; i++) {
        nodeDummy.position.copy(nodePositions[i]);
        nodeDummy.scale.setScalar(1);
        nodeDummy.updateMatrix();
        nodeMesh.setMatrixAt(i, nodeDummy.matrix);
    }
    nodeMesh.instanceMatrix.needsUpdate = true;
    act3Group.add(nodeMesh);

    const filamentVerts = [];
    for (let i = 0; i < nodeCount; i++) {
        for (let j = i + 1; j < nodeCount; j++) {
            if (nodePositions[i].distanceTo(nodePositions[j]) < 4.5) {
                filamentVerts.push(
                    nodePositions[i].x, nodePositions[i].y, nodePositions[i].z,
                    nodePositions[j].x, nodePositions[j].y, nodePositions[j].z
                );
            }
        }
    }
    const filamentGeo = new THREE.BufferGeometry();
    filamentGeo.setAttribute("position", new THREE.Float32BufferAttribute(filamentVerts, 3));
    const filamentDarkCol = new THREE.Color(0x34d399);
    const filamentLightCol = new THREE.Color(0x047857);
    const filamentMat = new THREE.LineBasicMaterial({
        color: isLightTheme ? filamentLightCol.getHex() : filamentDarkCol.getHex(),
        transparent: true,
        opacity: 0.34,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    const constellationLines = new THREE.LineSegments(filamentGeo, filamentMat);
    act3Group.add(constellationLines);

    const audioLight = new THREE.PointLight(0x34d399, 2.2, 28, 1.6);
    act3Group.add(audioLight);

    // =========================================================================
    // ACT 04: 3D PROJECT MONOLITH GALLERY (center: 0, 3.2, -92)
    // Spaced cleanly (6.76m chord vs 5.10m panel width -> 1.66m gap, zero overlap!)
    // =========================================================================
    const act4Group = new THREE.Group();
    act4Group.position.set(0, 3.2, -92);
    scene.add(act4Group);

    const textureLoader = new THREE.TextureLoader();
    const monoliths = [];
    const monolithTextures = [];
    let focusedMonolithIdx = 0;

    const arcRadius = 15.5;
    const arcAngles = [-0.66, -0.22, 0.22, 0.66];
    const monolithBackDark = new THREE.Color(0x0a140d);
    const monolithBackLight = new THREE.Color(0xd1e7da);
    const monolithRailDark = new THREE.Color(0x22c55e);
    const monolithRailLight = new THREE.Color(0x047857);

    act4Group.updateMatrixWorld(true);

    projectsData.forEach((proj, idx) => {
        const mGroup = new THREE.Group();
        const angle = arcAngles[idx] ?? 0;
        const bx = Math.sin(angle) * arcRadius;
        const bz = -Math.cos(angle) * arcRadius + arcRadius * 0.72;
        mGroup.position.set(bx, 0, bz);
        act4Group.add(mGroup);
        mGroup.updateMatrixWorld(true);
        mGroup.lookAt(0, 3.2, -72);

        const tex = textureLoader.load(
            proj.image,
            undefined,
            undefined,
            () => console.warn("[World3D] Could not load monolith texture:", proj.image)
        );
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        monolithTextures.push(tex);

        // Concave curved 16:9 display panel with exact un-mirrored UVs facing +Z
        const screenGeo = new THREE.PlaneGeometry(4.9, 2.76, 24, 1);
        const sPos = screenGeo.attributes.position;
        for (let vi = 0; vi < sPos.count; vi++) {
            const vx = sPos.getX(vi);
            sPos.setZ(vi, vx * vx * 0.032);
        }
        screenGeo.computeVertexNormals();

        const screenMat = new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.24,
            metalness: 0.12,
            emissive: new THREE.Color(0xffffff),
            emissiveMap: tex,
            emissiveIntensity: 0.30,
            side: THREE.FrontSide
        });
        const screenMesh = new THREE.Mesh(screenGeo, screenMat);
        screenMesh.position.z = 0.02;
        mGroup.add(screenMesh);

        // Glowing emerald frame rails (top & bottom)
        const railMat = new THREE.MeshStandardMaterial({
            color: monolithRailDark.getHex(),
            emissive: monolithRailDark.getHex(),
            emissiveIntensity: 0.85,
            roughness: 0.25,
            metalness: 0.76
        });
        const railGeo = new THREE.BoxGeometry(5.02, 0.075, 0.15);
        const topRail = new THREE.Mesh(railGeo, railMat);
        topRail.position.set(0, 1.48, 0.05);
        const botRail = new THREE.Mesh(railGeo, railMat);
        botRail.position.set(0, -1.48, 0.05);
        mGroup.add(topRail, botRail);

        // Obsidian / Frosted-Jade backplate
        const backPlateMat = new THREE.MeshStandardMaterial({
            color: monolithBackDark.getHex(),
            roughness: 0.5,
            metalness: 0.35,
            transparent: true,
            opacity: 0.88
        });
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(5.1, 3.04, 0.12), backPlateMat);
        backPlate.position.set(0, 0, -0.20);
        mGroup.add(backPlate);

        // Compute clean forward lift direction toward gallery viewer (local space of act4Group)
        const forwardDir = new THREE.Vector3(-bx, 0, 18 - bz).normalize();

        mGroup.userData = {
            basePos: mGroup.position.clone(),
            forwardDir,
            screenMat,
            railMat,
            backPlateMat,
            hoverLerp: idx === 0 ? 1 : 0
        };
        monoliths.push(mGroup);
    });

    const galleryLight = new THREE.PointLight(0x34d399, 2.2, 36, 1.5);
    galleryLight.position.set(0, 5.2, 8);
    act4Group.add(galleryLight);

    // =========================================================================
    // ACT 05: 4-SEASON FLOATING BONSAI ISLAND + X-RAY HOLOGRAM (0, 0, -142)
    // =========================================================================
    const act5Group = new THREE.Group();
    act5Group.position.copy(BONSAI_ORIGIN);
    scene.add(act5Group);

    const islandGroup = new THREE.Group();
    act5Group.add(islandGroup);

    const islandRockDark = new THREE.Color(0x0e1d13);
    const islandRockLight = new THREE.Color(0x335340);
    const islandMossDark = new THREE.Color(0x16321f);
    const islandMossLight = new THREE.Color(0x2d6a4f);

    const islandRockGeo = new THREE.CylinderGeometry(12.8, 9.6, 2.4, 28);
    const islandRockMat = new THREE.MeshStandardMaterial({
        color: islandRockDark.getHex(),
        roughness: 0.85,
        metalness: 0.16,
        flatShading: true
    });
    const islandRock = new THREE.Mesh(islandRockGeo, islandRockMat);
    islandRock.position.y = -1.2;
    islandGroup.add(islandRock);

    const islandMossGeo = new THREE.CylinderGeometry(12.6, 12.6, 0.36, 28);
    const islandMossMat = new THREE.MeshStandardMaterial({
        color: islandMossDark.getHex(),
        roughness: 0.78,
        metalness: 0.08
    });
    const islandMoss = new THREE.Mesh(islandMossGeo, islandMossMat);
    islandMoss.position.y = 0.06;
    islandGroup.add(islandMoss);

    const ringMat = new THREE.MeshStandardMaterial({
        color: SEASON_LIGHTS.spring.ring,
        emissive: SEASON_LIGHTS.spring.ring,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.62
    });
    const islandRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.16, 16, 64), ringMat);
    islandRing.rotation.x = Math.PI / 2;
    islandRing.position.y = -0.45;
    islandGroup.add(islandRing);

    // 7 Orbiting Floating Crystals around Bonsai Island
    const bonsaiCrystalMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x22c55e,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.78
    });
    const bonsaiCrystalGeo = new THREE.OctahedronGeometry(0.62, 0);
    const bonsaiCrystals = [];
    const crysRand = seededRandom(5505);
    for (let i = 0; i < 7; i++) {
        const c = new THREE.Mesh(bonsaiCrystalGeo, bonsaiCrystalMat);
        const angle = (i / 7) * Math.PI * 2;
        const dist = 14.6 + crysRand() * 2.2;
        c.position.set(Math.cos(angle) * dist, -0.5, Math.sin(angle) * dist);
        c.userData = {
            angle,
            dist,
            speed: 0.22 + crysRand() * 0.16,
            bobOffset: crysRand() * Math.PI * 2,
            bobSpeed: 1.1 + crysRand() * 0.5
        };
        islandGroup.add(c);
        bonsaiCrystals.push(c);
    }

    // Procedural Bonsai Tree — MERGED into 1 single BufferGeometry (1 draw call!)
    const treeGroup = new THREE.Group();
    act5Group.add(treeGroup);

    const branchGeometries = [];
    const leafData = [];
    const treeRand = seededRandom(2026);
    const upVec = new THREE.Vector3(0, 1, 0);

    function buildProceduralBranch(startPoint, dir, length, radius, level) {
        if (level === 0) return;

        const segGeo = new THREE.CylinderGeometry(radius * 0.72, radius, length, 7, 1);
        const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
        const midPoint = startPoint.clone().addScaledVector(dir, length * 0.5);
        const mat4 = new THREE.Matrix4().compose(midPoint, quat, new THREE.Vector3(1, 1, 1));
        segGeo.applyMatrix4(mat4);
        branchGeometries.push(segGeo);

        const endPoint = startPoint.clone().addScaledVector(dir, length);

        if (level <= 3) {
            const clusterCount = level === 1 ? 4 : level === 2 ? 3 : 2;
            for (let c = 0; c < clusterCount; c++) {
                const baseSize = radius * (4.8 + treeRand() * 2.8);
                const spread = baseSize * 0.72;
                leafData.push({
                    position: endPoint.clone().add(
                        new THREE.Vector3(
                            (treeRand() - 0.5) * spread,
                            (treeRand() - 0.5) * spread * 0.65,
                            (treeRand() - 0.5) * spread
                        )
                    ),
                    rotation: new THREE.Euler(treeRand() * Math.PI, treeRand() * Math.PI, treeRand() * Math.PI),
                    baseScale: baseSize * (0.8 + treeRand() * 0.4),
                    phase: treeRand() * Math.PI * 2,
                    paletteIndex: Math.floor(treeRand() * 5)
                });
            }
        }

        const childCount = level >= 4 ? 3 : 2;
        for (let i = 0; i < childCount; i++) {
            const spreadAngle = (0.42 + treeRand() * 0.30) * Math.PI;
            const axis = new THREE.Vector3(
                (treeRand() - 0.5) * 2,
                (treeRand() - 0.5) * 0.45,
                (treeRand() - 0.5) * 2
            ).normalize();
            const newDir = dir
                .clone()
                .applyAxisAngle(axis, (treeRand() - 0.5) * spreadAngle + 0.32)
                .normalize();
            // Encourage graceful sculpted Bonsai horizontal canopy spread (keeps crown inside viewport!)
            newDir.y = Math.max(0.14, newDir.y * 0.84);
            newDir.normalize();
            buildProceduralBranch(
                endPoint,
                newDir,
                length * (0.69 + treeRand() * 0.13),
                radius * 0.65,
                level - 1
            );
        }
    }

    buildProceduralBranch(new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0, 1, 0), 3.65, 0.92, 5);

    const rawMergedBranches = branchGeometries.length > 0 ? mergeGeometries(branchGeometries, false) : null;
    branchGeometries.forEach((g) => g.dispose());

    let mergedBranchesGeo = rawMergedBranches;
    if (!mergedBranchesGeo) {
        console.warn("[World3D] mergeGeometries() returned null; falling back to placeholder trunk geometry.");
        mergedBranchesGeo = new THREE.CylinderGeometry(0.42, 0.92, 4.2, 7, 1);
        mergedBranchesGeo.translate(0, 2.3, 0);
    }

    // Start OPAQUE (transparent toggled dynamically ONLY during X-Ray -> eliminates depth-sorting artifacts!)
    const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x452b1a,
        roughness: 0.86,
        metalness: 0.08,
        flatShading: true,
        transparent: false,
        depthWrite: true,
        opacity: 1
    });
    const mergedTreeMesh = new THREE.Mesh(mergedBranchesGeo, trunkMat);
    treeGroup.add(mergedTreeMesh);

    // X-Ray Wireframe Hologram Overlay (Theme-aware: crisp cyan in Dark, deep cobalt-emerald in Light!)
    const xrayUniforms = {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uScanY: { value: 6.0 },
        uIsLight: { value: themeBlend }
    };

    const xrayTreeMat = new THREE.ShaderMaterial({
        uniforms: xrayUniforms,
        wireframe: true,
        transparent: true,
        depthWrite: false,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `
            varying float vWorldY;
            void main() {
                vec4 localPos = vec4(position, 1.0);
                #ifdef USE_INSTANCING
                    localPos = instanceMatrix * localPos;
                #endif
                vec4 worldPos = modelMatrix * localPos;
                vWorldY = worldPos.y;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: `
            uniform float uOpacity;
            uniform float uScanY;
            uniform float uIsLight;
            varying float vWorldY;
            void main() {
                float scanDist = abs(vWorldY - uScanY);
                float scanBand = exp(-scanDist * 0.65);
                vec3 darkBase = vec3(0.18, 0.85, 0.62);
                vec3 darkScan = vec3(0.45, 0.95, 1.0);
                vec3 lightBase = vec3(0.02, 0.44, 0.34);
                vec3 lightScan = vec3(0.01, 0.46, 0.74);
                vec3 baseCol = mix(darkBase, lightBase, uIsLight);
                vec3 scanCol = mix(darkScan, lightScan, uIsLight);
                vec3 col = mix(baseCol, scanCol, scanBand);
                float alpha = uOpacity * (0.42 + scanBand * 0.58);
                if (alpha < 0.01) discard;
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
    const xrayTreeMesh = new THREE.Mesh(mergedBranchesGeo, xrayTreeMat);
    xrayTreeMesh.scale.setScalar(1.012);
    xrayTreeMesh.visible = false;
    treeGroup.add(xrayTreeMesh);

    const xrayIslandWire = new THREE.Mesh(islandRockGeo, xrayTreeMat);
    xrayIslandWire.position.copy(islandRock.position);
    xrayIslandWire.scale.setScalar(1.008);
    xrayIslandWire.visible = false;
    islandGroup.add(xrayIslandWire);

    const scanRingDark = new THREE.Color(0x38bdf8);
    const scanRingLight = new THREE.Color(0x0284c7);
    const scanRingMat = new THREE.MeshBasicMaterial({
        color: isLightTheme ? scanRingLight.getHex() : scanRingDark.getHex(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    const scanRing = new THREE.Mesh(new THREE.TorusGeometry(11.4, 0.09, 10, 72), scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 6.0;
    scanRing.visible = false;
    act5Group.add(scanRing);

    // GPU-Animated InstancedMesh Foliage (Zero per-frame CPU matrix loop!)
    const leafGeo = new THREE.DodecahedronGeometry(1, 0);
    const leafPhases = new Float32Array(leafData.length);
    for (let i = 0; i < leafData.length; i++) leafPhases[i] = leafData[i].phase;
    leafGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(leafPhases, 1));

    const leafShaderUniforms = {
        uWindTime: { value: 0 },
        uAudioBass: { value: 0 }
    };
    const leafMat = new THREE.MeshStandardMaterial({
        roughness: 0.44,
        metalness: 0.08,
        flatShading: true,
        transparent: false,
        depthWrite: true,
        opacity: 1
    });
    leafMat.customProgramCacheKey = () => "bonsai-leaf-wind-v2";
    leafMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = leafShaderUniforms.uWindTime;
        shader.uniforms.uAudioBass = leafShaderUniforms.uAudioBass;
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                `#include <common>
                attribute float aPhase;
                uniform float uWindTime;
                uniform float uAudioBass;`
            )
            .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                float sway = sin(uWindTime * 1.9 + aPhase) * (0.065 + uAudioBass * 0.08);
                transformed *= (1.0 + sway * 0.45);
                transformed.x += sin(uWindTime * 1.4 + aPhase) * 0.09;
                transformed.z += cos(uWindTime * 1.2 + aPhase) * 0.07;`
            );
    };

    // Dedicated X-Ray wireframe material for foliage synced to leafMat's GPU wind sway
    const xrayLeafMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: xrayUniforms.uTime,
            uOpacity: xrayUniforms.uOpacity,
            uScanY: xrayUniforms.uScanY,
            uIsLight: xrayUniforms.uIsLight,
            uWindTime: leafShaderUniforms.uWindTime,
            uAudioBass: leafShaderUniforms.uAudioBass
        },
        wireframe: true,
        transparent: true,
        depthWrite: false,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `
            attribute float aPhase;
            uniform float uWindTime;
            uniform float uAudioBass;
            varying float vWorldY;
            void main() {
                vec3 transformed = position;
                float sway = sin(uWindTime * 1.9 + aPhase) * (0.065 + uAudioBass * 0.08);
                transformed *= (1.0 + sway * 0.45);
                transformed.x += sin(uWindTime * 1.4 + aPhase) * 0.09;
                transformed.z += cos(uWindTime * 1.2 + aPhase) * 0.07;
                vec4 localPos = vec4(transformed, 1.0);
                #ifdef USE_INSTANCING
                    localPos = instanceMatrix * localPos;
                #endif
                vec4 worldPos = modelMatrix * localPos;
                vWorldY = worldPos.y;
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: xrayTreeMat.fragmentShader
    });

    const leafInstancedMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafData.length);
    const leafXrayMesh = new THREE.InstancedMesh(leafGeo, xrayLeafMat, leafData.length);
    const tmpObj = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    for (let i = 0; i < leafData.length; i++) {
        const d = leafData[i];
        tmpObj.position.copy(d.position);
        tmpObj.rotation.copy(d.rotation);
        tmpObj.scale.setScalar(d.baseScale);
        tmpObj.updateMatrix();
        leafInstancedMesh.setMatrixAt(i, tmpObj.matrix);
        // Slightly expand X-Ray leaf wireframe instances (1.025x) to eliminate Z-fighting against solid canopy
        tmpObj.scale.setScalar(d.baseScale * 1.025);
        tmpObj.updateMatrix();
        leafXrayMesh.setMatrixAt(i, tmpObj.matrix);
    }
    leafInstancedMesh.instanceMatrix.needsUpdate = true;
    leafXrayMesh.instanceMatrix.needsUpdate = true;
    leafXrayMesh.visible = false;
    treeGroup.add(leafInstancedMesh);
    treeGroup.add(leafXrayMesh);

    // GPU-Animated Weather Particles (1 single InstancedMesh, zero per-frame CPU Matrix4 rebuilds!)
    const weatherCount = isMobileInit ? 130 : 220;
    const weatherGeo = new THREE.PlaneGeometry(0.26, 0.34);
    const weatherOrigins = new Float32Array(weatherCount * 3);
    const weatherVels = new Float32Array(weatherCount * 3);
    const weatherRots = new Float32Array(weatherCount * 4);
    const weatherFlutters = new Float32Array(weatherCount * 2);
    const wRand = seededRandom(9905);

    for (let i = 0; i < weatherCount; i++) {
        const i3 = i * 3;
        const i4 = i * 4;
        const i2 = i * 2;
        weatherOrigins[i3] = (wRand() - 0.5) * 30;
        weatherOrigins[i3 + 1] = wRand() * 26 - 2.0;
        weatherOrigins[i3 + 2] = (wRand() - 0.5) * 30;

        weatherVels[i3] = (wRand() - 0.5) * 1.4;
        weatherVels[i3 + 1] = wRand();
        weatherVels[i3 + 2] = (wRand() - 0.5) * 1.4;

        weatherRots[i4] = wRand() * Math.PI;
        weatherRots[i4 + 1] = wRand() * Math.PI;
        weatherRots[i4 + 2] = wRand() * Math.PI;
        weatherRots[i4 + 3] = (wRand() - 0.5) * 2.4;

        weatherFlutters[i2] = 0.8 + wRand() * 1.1;
        weatherFlutters[i2 + 1] = wRand() * 10;
    }

    weatherGeo.setAttribute("aWeatherOrigin", new THREE.InstancedBufferAttribute(weatherOrigins, 3));
    weatherGeo.setAttribute("aWeatherVel", new THREE.InstancedBufferAttribute(weatherVels, 3));
    weatherGeo.setAttribute("aWeatherRot", new THREE.InstancedBufferAttribute(weatherRots, 4));
    weatherGeo.setAttribute("aWeatherFlutter", new THREE.InstancedBufferAttribute(weatherFlutters, 2));

    const weatherUniforms = {
        uWeatherTime: { value: 0 },
        uWeatherScale: { value: new THREE.Vector2(1.0, 1.35) },
        uWeatherSpeed: { value: new THREE.Vector2(-2.0, -1.5) },
        uWeatherBounds: { value: new THREE.Vector4(-2.0, 26.0, 15.0, 15.0) }
    };

    const weatherMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.86,
        depthWrite: false
    });
    weatherMat.customProgramCacheKey = () => "bonsai-weather-gpu-v1";
    weatherMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWeatherTime = weatherUniforms.uWeatherTime;
        shader.uniforms.uWeatherScale = weatherUniforms.uWeatherScale;
        shader.uniforms.uWeatherSpeed = weatherUniforms.uWeatherSpeed;
        shader.uniforms.uWeatherBounds = weatherUniforms.uWeatherBounds;
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                `#include <common>
                attribute vec3 aWeatherOrigin;
                attribute vec3 aWeatherVel;
                attribute vec4 aWeatherRot;
                attribute vec2 aWeatherFlutter;
                uniform float uWeatherTime;
                uniform vec2 uWeatherScale;
                uniform vec2 uWeatherSpeed;
                uniform vec4 uWeatherBounds;`
            )
            .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                float wt = uWeatherTime;
                float yMin = uWeatherBounds.x;
                float ySpan = uWeatherBounds.y;
                float halfX = uWeatherBounds.z;
                float halfZ = uWeatherBounds.w;

                float vy = uWeatherSpeed.x + aWeatherVel.y * uWeatherSpeed.y;
                float rawY = aWeatherOrigin.y + vy * wt;
                float wy = yMin + mod(rawY - yMin, ySpan);
                float cycle = floor((rawY - yMin) / ySpan);
                float normY = (wy - yMin) / ySpan;
                float travelFrac = vy >= 0.0 ? normY : (1.0 - normY);
                float localAge = travelFrac * (ySpan / max(abs(vy), 0.001));

                float spawnX = mod(aWeatherOrigin.x + cycle * 9.37 + halfX, halfX * 2.0) - halfX;
                float spawnZ = mod(aWeatherOrigin.z + cycle * 13.73 + halfZ, halfZ * 2.0) - halfZ;
                float wPhase = aWeatherFlutter.y;
                float wFlutter = aWeatherFlutter.x;
                float wx = spawnX + aWeatherVel.x * localAge + sin(wt * 1.6 + wPhase) * wFlutter;
                float wz = spawnZ + aWeatherVel.z * localAge + cos(wt * 1.3 + wPhase) * wFlutter;

                vec3 wp = vec3(transformed.x * uWeatherScale.x, transformed.y * uWeatherScale.y, transformed.z);

                float rx = aWeatherRot.x + aWeatherRot.w * wt;
                float ry = aWeatherRot.y + aWeatherRot.w * 0.85 * wt;
                float rz = aWeatherRot.z;

                float cz = cos(rz); float sz = sin(rz);
                wp = vec3(wp.x * cz - wp.y * sz, wp.x * sz + wp.y * cz, wp.z);

                float cy = cos(ry); float sy = sin(ry);
                wp = vec3(wp.x * cy + wp.z * sy, wp.y, -wp.x * sy + wp.z * cy);

                float cx = cos(rx); float sx = sin(rx);
                wp = vec3(wp.x, wp.y * cx - wp.z * sx, wp.y * sx + wp.z * cx);

                float edgeFade = smoothstep(0.0, 0.07, normY) * (1.0 - smoothstep(0.93, 1.0, normY));
                wp *= edgeFade;

                transformed = wp + vec3(wx, wy, wz);`
            );
    };

    const weatherInstanced = new THREE.InstancedMesh(weatherGeo, weatherMat, weatherCount);
    const identityMat = new THREE.Matrix4();
    for (let i = 0; i < weatherCount; i++) {
        weatherInstanced.setMatrixAt(i, identityMat);
    }
    weatherInstanced.instanceMatrix.needsUpdate = true;
    // Vertices are positioned dynamically in the GPU vertex shader across the island bounds
    weatherInstanced.frustumCulled = false;
    if (reducedMotion) weatherInstanced.visible = false;
    act5Group.add(weatherInstanced);

    const canopyLight = new THREE.PointLight(SEASON_LIGHTS.spring.canopy, 2.6, 38, 1.7);
    canopyLight.position.set(0, 9.2, 0);
    act5Group.add(canopyLight);

    const underLight = new THREE.PointLight(0x22c55e, 1.8, 32, 1.8);
    underLight.position.set(0, -4.2, 0);
    act5Group.add(underLight);

    let currentSeason = null;
    let manualSeasonOverride = false;
    let isXrayEnabled = false;
    let xrayBlend = 0;
    let solidBonsaiWasTransparent = false;

    function updateWeatherColors(season, lightMode) {
        if (season === "spring") {
            weatherUniforms.uWeatherScale.value.set(1.0, 1.35);
            weatherUniforms.uWeatherSpeed.value.set(-2.0, -1.5);
        } else if (season === "summer") {
            weatherUniforms.uWeatherScale.value.set(0.65, 0.65);
            weatherUniforms.uWeatherSpeed.value.set(1.3, 1.12);
        } else if (season === "autumn") {
            weatherUniforms.uWeatherScale.value.set(1.18, 1.48);
            weatherUniforms.uWeatherSpeed.value.set(-2.5, -1.5);
        } else {
            weatherUniforms.uWeatherScale.value.set(0.64, 0.64);
            weatherUniforms.uWeatherSpeed.value.set(-1.6, -0.96);
        }

        for (let i = 0; i < weatherCount; i++) {
            if (season === "spring") {
                tmpColor.setHex(
                    lightMode
                        ? i % 2 === 0 ? 0xf472b6 : 0xe11d74
                        : i % 2 === 0 ? 0xffb7c5 : 0xff70a6
                );
            } else if (season === "summer") {
                tmpColor.setHex(
                    lightMode
                        ? i % 2 === 0 ? 0x059669 : 0x16a34a
                        : i % 2 === 0 ? 0x4ade80 : 0xfef08a
                );
            } else if (season === "autumn") {
                tmpColor.setHex([0xf59e0b, 0xf97316, 0xef4444][i % 3]);
            } else {
                tmpColor.setHex(
                    lightMode
                        ? i % 3 === 0 ? 0x0284c7 : 0x38bdf8
                        : i % 3 === 0 ? 0x7dd3fc : 0xffffff
                );
            }
            weatherInstanced.setColorAt(i, tmpColor);
        }
        if (weatherInstanced.instanceColor) weatherInstanced.instanceColor.needsUpdate = true;
    }

    function applySeason(season, isManual = false) {
        if (!SEASON_PALETTES[season]) return;
        if (isManual) manualSeasonOverride = true;
        if (season === currentSeason && !isManual) return;
        currentSeason = season;

        const palette = SEASON_PALETTES[season];
        const lights = SEASON_LIGHTS[season];

        for (let i = 0; i < leafData.length; i++) {
            tmpColor.setHex(palette[leafData[i].paletteIndex % palette.length]);
            leafInstancedMesh.setColorAt(i, tmpColor);
        }
        if (leafInstancedMesh.instanceColor) leafInstancedMesh.instanceColor.needsUpdate = true;

        canopyLight.color.setHex(lights.canopy);
        ringMat.color.setHex(lights.ring);
        ringMat.emissive.setHex(lights.ring);
        bonsaiCrystalMat.color.setHex(lights.crystal);
        bonsaiCrystalMat.emissive.setHex(lights.ring);

        updateWeatherColors(season, isLightTheme);

        window.dispatchEvent(new CustomEvent("fot:seasonchange", { detail: { season, manual: isManual } }));
    }
    applySeason("spring", false);

    // =========================================================================
    // ACT 06: TWILIGHT COFFEE HORIZON (positioned cleanly in open upper-left sky on desktop!)
    // =========================================================================
    const act6Group = new THREE.Group();
    act6Group.position.set(isMobileInit ? 0.0 : -6.2, isMobileInit ? 4.2 : 2.5, -188);
    act6Group.scale.setScalar(1.04);
    scene.add(act6Group);

    const cupPoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(1.45, 0.0),
        new THREE.Vector2(1.72, 0.45),
        new THREE.Vector2(2.02, 2.35),
        new THREE.Vector2(2.12, 2.95),
        new THREE.Vector2(1.94, 2.95),
        new THREE.Vector2(1.82, 2.3),
        new THREE.Vector2(1.38, 0.32),
        new THREE.Vector2(0.0, 0.32)
    ];
    const cupDarkCol = new THREE.Color(0x16261c);
    const cupLightCol = new THREE.Color(0xf2fbf5);
    const saucerDarkCol = new THREE.Color(0x0f1f15);
    const saucerLightCol = new THREE.Color(0x86d9b1);
    const rimAmberDark = new THREE.Color(0xf59e0b);
    const rimAmberLight = new THREE.Color(0xf59e0b);

    const cupMat = new THREE.MeshStandardMaterial({
        color: cupDarkCol.getHex(),
        roughness: 0.28,
        metalness: 0.32
    });
    const cupMesh = new THREE.Mesh(new THREE.LatheGeometry(cupPoints, 40), cupMat);
    cupMesh.position.y = 0.35;
    act6Group.add(cupMesh);

    const handleMesh = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.16, 12, 28, Math.PI * 1.1), cupMat);
    handleMesh.position.set(2.0, 1.85, 0);
    handleMesh.rotation.z = -Math.PI * 0.55;
    act6Group.add(handleMesh);

    const coffeeLiquid = new THREE.Mesh(
        new THREE.CircleGeometry(1.88, 36),
        new THREE.MeshStandardMaterial({
            color: 0x4b2910,
            emissive: 0x78350f,
            emissiveIntensity: 0.52,
            roughness: 0.15,
            metalness: 0.28
        })
    );
    coffeeLiquid.rotation.x = -Math.PI / 2;
    coffeeLiquid.position.y = 2.88;
    act6Group.add(coffeeLiquid);

    const saucerMat = new THREE.MeshStandardMaterial({
        color: saucerDarkCol.getHex(),
        roughness: 0.35,
        metalness: 0.38
    });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 2.3, 0.28, 40), saucerMat);
    saucer.position.y = 0.14;
    act6Group.add(saucer);

    const saucerRimMat = new THREE.MeshStandardMaterial({
        color: rimAmberDark.getHex(),
        emissive: rimAmberDark.getHex(),
        emissiveIntensity: 0.95
    });
    const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(3.52, 0.048, 10, 64), saucerRimMat);
    saucerRim.rotation.x = Math.PI / 2;
    saucerRim.position.y = 0.28;
    act6Group.add(saucerRim);

    // Subtle twilight ambient horizon halo around coffee pedestal
    const twilightHaloMat = new THREE.MeshBasicMaterial({
        color: rimAmberDark.getHex(),
        transparent: true,
        opacity: 0.32
    });
    const twilightHalo = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.024, 8, 72), twilightHaloMat);
    twilightHalo.rotation.x = Math.PI / 2;
    twilightHalo.position.y = 0.15;
    act6Group.add(twilightHalo);

    // Rising Volumetric Bokeh Steam Particles
    const steamCount = 110;
    const steamGeo = new THREE.BufferGeometry();
    const steamPos = new Float32Array(steamCount * 3);
    const steamSeed = new Float32Array(steamCount);
    const sRand = seededRandom(6606);
    for (let i = 0; i < steamCount; i++) {
        const a = sRand() * Math.PI * 2;
        const r = sRand() * 1.45;
        steamPos[i * 3] = Math.cos(a) * r;
        steamPos[i * 3 + 1] = 3.0 + sRand() * 7.5;
        steamPos[i * 3 + 2] = Math.sin(a) * r;
        steamSeed[i] = sRand();
    }
    steamGeo.setAttribute("position", new THREE.BufferAttribute(steamPos, 3));
    steamGeo.setAttribute("aSeed", new THREE.BufferAttribute(steamSeed, 1));

    const steamUniforms = {
        uTime: { value: 0 },
        uIsLight: { value: themeBlend }
    };
    const steamMat = new THREE.ShaderMaterial({
        uniforms: steamUniforms,
        transparent: true,
        depthWrite: false,
        blending: isLightTheme ? THREE.NormalBlending : THREE.AdditiveBlending,
        vertexShader: `
            attribute float aSeed;
            uniform float uTime;
            varying float vLife;
            void main() {
                float life = fract(aSeed + uTime * 0.13);
                vLife = life;
                vec3 p = position;
                p.y = 3.0 + life * 7.8;
                p.x += sin(uTime * 1.1 + aSeed * 18.0) * (0.4 + life * 1.35);
                p.z += cos(uTime * 0.9 + aSeed * 14.0) * (0.4 + life * 1.15);
                vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
                gl_PointSize = (28.0 + life * 50.0) * (10.0 / max(1.0, -mvPosition.z));
                gl_Position = projectionMatrix * mvPosition;
            }
        `,
        fragmentShader: `
            uniform float uIsLight;
            varying float vLife;
            void main() {
                float d = length(gl_PointCoord - vec2(0.5));
                float soft = 1.0 - smoothstep(0.05, 0.5, d);
                float fade = sin(vLife * 3.14159);
                vec3 darkCol = mix(vec3(0.96, 0.72, 0.34), vec3(0.18, 0.72, 0.48), vLife * 0.42);
                vec3 lightCol = mix(vec3(0.96, 0.68, 0.24), vec3(0.20, 0.76, 0.56), vLife * 0.45);
                vec3 col = mix(darkCol, lightCol, uIsLight);
                float alpha = soft * fade * mix(0.28, 0.14, uIsLight);
                gl_FragColor = vec4(col, alpha);
            }
        `
    });
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    act6Group.add(steamPoints);

    const twilightWarmLight = new THREE.PointLight(0xf59e0b, 2.8, 36, 1.5);
    twilightWarmLight.position.set(4, 6.5, 5);
    act6Group.add(twilightWarmLight);

    // =========================================================================
    // Bonsai Interactive OrbitControls Mode
    // =========================================================================
    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enabled = false;
    orbitControls.enableDamping = true;
    orbitControls.dampingFactor = 0.06;
    orbitControls.autoRotate = true;
    orbitControls.autoRotateSpeed = 0.95;
    orbitControls.maxPolarAngle = Math.PI / 2 + 0.08;
    orbitControls.minPolarAngle = 0.18;
    orbitControls.minDistance = 13;
    orbitControls.maxDistance = 58;
    orbitControls.target.copy(BONSAI_TARGET);

    const BONSAI_TARGET_PORTRAIT = new THREE.Vector3(0, 10.0, -142);
    const BONSAI_ORBIT_PORTRAIT = new THREE.Vector3(0, 15.0, -95.5);

    function getActiveBonsaiTarget() {
        return camera.aspect < 0.75 ? BONSAI_TARGET_PORTRAIT : BONSAI_TARGET;
    }

    function getActiveBonsaiOrbitDefault() {
        return camera.aspect < 0.75 ? BONSAI_ORBIT_PORTRAIT : BONSAI_ORBIT_DEFAULT;
    }

    let isBonsaiInteractive = false;
    let isAutoRotating = true;
    let orbitExitBlend = 0;
    const orbitExitCamPos = new THREE.Vector3();
    const orbitExitLookPos = new THREE.Vector3();
    const handOrbitOffset = new THREE.Vector3();

    function setBonsaiInteractive(enabled, opts = {}) {
        const next = Boolean(enabled);
        const wasInteractive = isBonsaiInteractive;
        isBonsaiInteractive = next;
        orbitControls.enabled = isBonsaiInteractive;
        canvas.classList.toggle("interactive-3d", isBonsaiInteractive);
        document.body.classList.toggle("bonsai-interactive-mode", isBonsaiInteractive);

        if (isBonsaiInteractive) {
            orbitExitBlend = 0;
            if (typeof opts.autoRotate === "boolean") {
                isAutoRotating = opts.autoRotate;
                orbitControls.autoRotate = isAutoRotating;
            }
            const activeTarget = getActiveBonsaiTarget();
            orbitControls.target.copy(activeTarget);
            if (camera.position.distanceTo(activeTarget) > 54) {
                camera.position.copy(getActiveBonsaiOrbitDefault());
            }
            orbitControls.update();
        } else if (wasInteractive && !reducedMotion) {
            // Smoothly blend back to scroll rail instead of jarring 1-frame jump
            orbitExitCamPos.copy(camera.position);
            orbitExitLookPos.copy(orbitControls.target);
            orbitExitBlend = 1.0;
        }
        window.dispatchEvent(
            new CustomEvent("fot:bonsaiinteractive", { detail: { enabled: isBonsaiInteractive } })
        );
    }

    function setBonsaiAutoRotate(enabled) {
        isAutoRotating = Boolean(enabled);
        orbitControls.autoRotate = isAutoRotating;
    }

    function resetBonsaiView() {
        treeGroup.rotation.y = 0;
        islandGroup.rotation.y = 0;
        orbitControls.target.copy(getActiveBonsaiTarget());
        if (isBonsaiInteractive) {
            camera.position.copy(getActiveBonsaiOrbitDefault());
            orbitControls.update();
        }
    }

    function setXrayMode(enabled) {
        isXrayEnabled = Boolean(enabled);
        window.dispatchEvent(new CustomEvent("fot:xraychange", { detail: { enabled: isXrayEnabled } }));
    }

    function applyHandOrbitDelta(dTheta, dPhi, dRadius) {
        if (!isBonsaiInteractive) setBonsaiInteractive(true, { autoRotate: false });
        const target = orbitControls.target;
        handOrbitOffset.subVectors(camera.position, target);
        let radius = handOrbitOffset.length();
        const theta = Math.atan2(handOrbitOffset.x, handOrbitOffset.z) + dTheta;
        let phi = Math.acos(Math.max(-1, Math.min(1, handOrbitOffset.y / Math.max(0.1, radius)))) + dPhi;
        phi = Math.max(0.2, Math.min(Math.PI / 2 + 0.05, phi));
        radius = Math.max(13, Math.min(48, radius + dRadius));

        handOrbitOffset.set(
            radius * Math.sin(phi) * Math.sin(theta),
            radius * Math.cos(phi),
            radius * Math.sin(phi) * Math.cos(theta)
        );
        camera.position.copy(target).add(handOrbitOffset);
        camera.lookAt(target);
        orbitControls.update();
    }

    // =========================================================================
    // Theme Material Sync (Runs ONLY while themeBlend is transitioning!)
    // =========================================================================
    function syncThemeMaterials(b) {
        const isLightNow = b > 0.5;
        if (isLightNow !== lastBlendingIsLight) {
            lastBlendingIsLight = isLightNow;
            const targetBlending = isLightNow ? THREE.NormalBlending : THREE.AdditiveBlending;
            dustMat.blending = targetBlending;
            dustMat.needsUpdate = true;
            filamentMat.blending = targetBlending;
            filamentMat.needsUpdate = true;
            xrayTreeMat.blending = targetBlending;
            xrayTreeMat.needsUpdate = true;
            xrayLeafMat.blending = targetBlending;
            xrayLeafMat.needsUpdate = true;
            scanRingMat.blending = targetBlending;
            scanRingMat.needsUpdate = true;
            steamMat.blending = targetBlending;
            steamMat.needsUpdate = true;
            updateWeatherColors(currentSeason, isLightNow);
        }

        currentBgColor.copy(darkBgColor).lerp(lightBgColor, b);
        scene.background.copy(currentBgColor);
        scene.fog.color.copy(currentBgColor);
        scene.fog.density = THREE.MathUtils.lerp(0.0096, 0.0066, b);

        renderer.toneMappingExposure = THREE.MathUtils.lerp(1.08, 1.0, b);

        hemiLight.color.lerpColors(hemiSkyDark, hemiSkyLight, b);
        hemiLight.groundColor.lerpColors(hemiGroundDark, hemiGroundLight, b);
        hemiLight.intensity = THREE.MathUtils.lerp(0.76, 1.38, b);

        keyLight.color.lerpColors(keyDarkColor, keyLightColor, b);
        keyLight.intensity = THREE.MathUtils.lerp(1.25, 1.52, b);

        rimLight.color.lerpColors(rimDarkColor, rimLightColor, b);
        rimLight.intensity = THREE.MathUtils.lerp(0.85, 0.52, b);

        dustMat.color.lerpColors(dustDarkTint, dustLightTint, b);
        dustMat.opacity = THREE.MathUtils.lerp(0.78, 0.26, b);
        dustMat.size = THREE.MathUtils.lerp(0.42, 0.32, b);

        if (bloomPass) {
            bloomPass.threshold = THREE.MathUtils.lerp(0.76, 0.96, b);
            bloomPass.strength = baseBloomStrength * THREE.MathUtils.lerp(1.0, 0.22, b);
        }

        terrainUniforms.uIsLight.value = b;
        xrayUniforms.uIsLight.value = b;
        steamUniforms.uIsLight.value = b;

        // Act 01 Portal Rings
        portalRings.forEach((rg) => {
            const u = rg.userData;
            u.torusMat.color.lerpColors(u.cDark, u.cLight, b);
            u.torusMat.emissive.lerpColors(u.cDark, u.cLight, b);
            u.torusMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 0.24, b);
            u.haloMat.color.lerpColors(u.cDark, u.cLight, b);
            u.haloMat.opacity = THREE.MathUtils.lerp(0.34, 0.52, b);
            u.beaconMat.emissive.lerpColors(u.cDark, u.cLight, b);
            u.beaconMat.emissiveIntensity = THREE.MathUtils.lerp(1.15, 0.3, b);
        });

        // Act 02 Peak & Skill Rings (airy crystalline emerald quartz in Light Theme so title stays crisp!)
        peakSolidMat.color.lerpColors(peakSolidDark, peakSolidLight, b);
        peakSolidMat.emissive.lerpColors(peakEmissiveDark, peakEmissiveLight, b);
        peakSolidMat.emissiveIntensity = THREE.MathUtils.lerp(0.46, 0.16, b);
        peakSolidMat.metalness = THREE.MathUtils.lerp(0.48, 0.16, b);
        peakWireMat.color.lerpColors(peakWireDark, peakWireLight, b);
        peakWireMat.opacity = THREE.MathUtils.lerp(0.72, 0.58, b);
        skillOrbitRings.forEach((og) => {
            const u = og.userData;
            u.ringMat.color.lerpColors(u.cDark, u.cLight, b);
            u.ringMat.opacity = THREE.MathUtils.lerp(0.55, 0.72, b);
            u.satMat.emissive.lerpColors(u.cDark, u.cLight, b);
            u.satMat.emissiveIntensity = THREE.MathUtils.lerp(1.25, 0.35, b);
        });

        // Act 03 Audio Constellation
        coreMat.color.lerpColors(coreDarkCol, coreLightCol, b);
        coreMat.emissive.lerpColors(coreEmissiveDark, coreEmissiveLight, b);
        audioCoreWireMat.color.lerpColors(filamentDarkCol, filamentLightCol, b);
        audioCoreWireMat.opacity = THREE.MathUtils.lerp(0.45, 0.65, b);
        nodeMat.color.lerpColors(nodeMatDarkCol, nodeMatLightCol, b);
        nodeMat.emissive.lerpColors(coreEmissiveDark, coreEmissiveLight, b);
        nodeMat.emissiveIntensity = THREE.MathUtils.lerp(0.72, 0.25, b);
        filamentMat.color.lerpColors(filamentDarkCol, filamentLightCol, b);

        // Act 04 Monoliths
        monoliths.forEach((m) => {
            const u = m.userData;
            u.backPlateMat.color.lerpColors(monolithBackDark, monolithBackLight, b);
            u.railMat.color.lerpColors(monolithRailDark, monolithRailLight, b);
            u.railMat.emissive.lerpColors(monolithRailDark, monolithRailLight, b);
        });

        // Act 05 Bonsai Island & Scan Ring
        islandRockMat.color.lerpColors(islandRockDark, islandRockLight, b);
        islandMossMat.color.lerpColors(islandMossDark, islandMossLight, b);
        ringMat.emissiveIntensity = THREE.MathUtils.lerp(0.9, 0.28, b);
        bonsaiCrystalMat.emissiveIntensity = THREE.MathUtils.lerp(0.7, 0.22, b);
        scanRingMat.color.lerpColors(scanRingDark, scanRingLight, b);

        // Act 06 Twilight Coffee (glossy porcelain-emerald ceramic in Light Theme — zero dark smudges!)
        cupMat.color.lerpColors(cupDarkCol, cupLightCol, b);
        cupMat.metalness = THREE.MathUtils.lerp(0.32, 0.08, b);
        cupMat.roughness = THREE.MathUtils.lerp(0.28, 0.22, b);
        saucerMat.color.lerpColors(saucerDarkCol, saucerLightCol, b);
        saucerMat.metalness = THREE.MathUtils.lerp(0.38, 0.10, b);
        saucerRimMat.color.lerpColors(rimAmberDark, rimAmberLight, b);
        saucerRimMat.emissive.lerpColors(rimAmberDark, rimAmberLight, b);
        saucerRimMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 0.32, b);
        twilightHaloMat.color.lerpColors(rimAmberDark, rimAmberLight, b);
        twilightHaloMat.opacity = THREE.MathUtils.lerp(0.32, 0.42, b);
        twilightWarmLight.intensity = THREE.MathUtils.lerp(2.8, 1.35, b);
    }
    syncThemeMaterials(themeBlend);
    lastAppliedThemeBlend = themeBlend;

    // =========================================================================
    // Scroll State, Pointer Parallax & Resize / Context Recovery
    // =========================================================================
    let targetScrollProgress = 0;
    let smoothScrollProgress = 0;
    let pointerNormX = 0;
    let pointerNormY = 0;
    let smoothPointerX = 0;
    let smoothPointerY = 0;

    function setTheme(light) {
        const next = Boolean(light);
        if (next === isLightTheme) return;
        isLightTheme = next;
    }

    function handleThemeChange(e) {
        const detail = e?.detail;
        const next =
            typeof detail?.isLight === "boolean"
                ? detail.isLight
                : document.documentElement.classList.contains("light-theme");
        setTheme(next);
    }

    function handleMouseMove(e) {
        pointerNormX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        pointerNormY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    }

    function handleResize() {
        if (isDisposed) return;
        updateCameraProjection();
        applyQualitySettings(currentQuality);
        const mobileNow = window.innerWidth <= 900;
        act6Group.position.set(mobileNow ? 0.0 : -6.2, mobileNow ? 4.2 : 2.5, -188);
    }

    function handleContextLost(e) {
        e.preventDefault();
        isContextLost = true;
    }

    function handleContextRestored() {
        if (isDisposed) return;
        isContextLost = false;
        disposeComposer();
        if (softParticleTex) {
            softParticleTex.needsUpdate = true;
        }
        monolithTextures.forEach((tex) => {
            if (tex && tex.image) tex.needsUpdate = true;
        });
        applyQualitySettings(currentQuality);
    }

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("fot:themechange", handleThemeChange);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    // Pre-allocated scratch vectors/objects (ZERO per-frame GC allocations!)
    const railPos = new THREE.Vector3();
    const railLook = new THREE.Vector3();
    const camOffset = new THREE.Vector3();
    const tmpWorldTarget = new THREE.Vector3();
    const tmpLift = new THREE.Vector3();

    let elapsed = 0;
    let tickCount = 0;

    function tick(deltaMs, fft = { bass: 0, mid: 0, treble: 0, energy: 0, bands: null }) {
        if (isDisposed || document.hidden || isContextLost) return;
        tickCount++;

        // Clamp delta for refresh-rate independence (60Hz / 120Hz / 144Hz identical speed)
        const dt = Math.min((deltaMs || 16.67) / 1000, 0.05);
        elapsed += dt;

        const scrollGap = Math.abs(targetScrollProgress - smoothScrollProgress);
        const catchupSpeed = scrollGap > 0.22 ? 22.0 : 12.0;
        const lerpRate = reducedMotion ? 1.0 : Math.min(1, 1 - Math.exp(-catchupSpeed * dt));
        smoothScrollProgress += (targetScrollProgress - smoothScrollProgress) * lerpRate;
        smoothPointerX += (pointerNormX - smoothPointerX) * Math.min(1, 1 - Math.exp(-6.0 * dt));
        smoothPointerY += (pointerNormY - smoothPointerY) * Math.min(1, 1 - Math.exp(-6.0 * dt));

        // Smooth Theme Transition (Dark Moss <-> Light Emerald)
        const targetTheme = isLightTheme ? 1 : 0;
        if (Math.abs(targetTheme - themeBlend) > 0.0005) {
            themeBlend += (targetTheme - themeBlend) * Math.min(1, dt * 6.5);
            if (Math.abs(targetTheme - themeBlend) <= 0.002) themeBlend = targetTheme;
        }
        if (Math.abs(themeBlend - lastAppliedThemeBlend) > 0.0005) {
            syncThemeMaterials(themeBlend);
            lastAppliedThemeBlend = themeBlend;
        }

        const bass = fft?.bass || 0;
        const mid = fft?.mid || 0;
        const treble = fft?.treble || 0;

        // 1. Update Camera (Paired Keyframed Rail vs Interactive Bonsai OrbitControls)
        if (isBonsaiInteractive) {
            orbitControls.update();
        } else {
            const t = THREE.MathUtils.clamp(smoothScrollProgress, 0, 1);
            sampleRailAt(t, railPos, railLook);

            // Smooth monolith focus aim + subtle horizontal pan in Act 04
            if (t >= 0.46 && t <= 0.66 && monoliths[focusedMonolithIdx]) {
                const act4Weight =
                    THREE.MathUtils.smoothstep(t, 0.46, 0.49) *
                    (1 - THREE.MathUtils.smoothstep(t, 0.63, 0.66));
                const targetM = monoliths[focusedMonolithIdx];
                targetM.getWorldPosition(tmpWorldTarget);
                railLook.lerp(tmpWorldTarget, act4Weight * 0.44);
                railPos.x = THREE.MathUtils.lerp(railPos.x, tmpWorldTarget.x * 0.32, act4Weight * 0.35);
            }

            // Portrait mobile Act 05 framing adjustment: pull back + shift tree lower into open mobile viewport window
            if (camera.aspect < 0.75 && t >= 0.67 && t <= 0.87) {
                const portraitAct5Weight =
                    THREE.MathUtils.smoothstep(t, 0.67, 0.70) *
                    (1 - THREE.MathUtils.smoothstep(t, 0.83, 0.87));
                railPos.z += portraitAct5Weight * 9.0;
                railPos.y += portraitAct5Weight * 1.1;
                railLook.y += portraitAct5Weight * 2.5;
            }

            const parallaxScale = reducedMotion ? 0 : 1.05;
            camOffset.set(smoothPointerX * parallaxScale, -smoothPointerY * parallaxScale * 0.5, 0);
            railPos.add(camOffset);

            if (orbitExitBlend > 0.002) {
                orbitExitBlend *= Math.exp(-8.5 * dt);
                if (orbitExitBlend < 0.003) orbitExitBlend = 0;
                camera.position.lerpVectors(railPos, orbitExitCamPos, orbitExitBlend);
                tmpWorldTarget.lerpVectors(railLook, orbitExitLookPos, orbitExitBlend);
                camera.lookAt(tmpWorldTarget);
            } else {
                camera.position.copy(railPos);
                camera.lookAt(railLook);
            }
        }

        // Spatial Zone Visibility Culling (keeps active draw calls lean & prevents cross-act photobombing!)
        const camZ = camera.position.z;
        act1Group.visible = !isBonsaiInteractive && camZ > -36;
        act2Group.visible = !isBonsaiInteractive && camZ < 10 && camZ > -68;
        act3Group.visible = !isBonsaiInteractive && camZ < -16 && camZ > -98;
        act4Group.visible = !isBonsaiInteractive && smoothScrollProgress < 0.695 && camZ < -44 && camZ > -104;
        act5Group.visible = isBonsaiInteractive || (camZ < -78 && camZ > -166);
        act6Group.visible = !isBonsaiInteractive && camZ < -126;

        // 2. Act 01 — Hero Portal animations
        if (act1Group.visible) {
            terrainUniforms.uTime.value = elapsed;
            terrainUniforms.uBass.value = bass;

            portalRings.forEach((rg, idx) => {
                if (!reducedMotion) {
                    rg.rotation.z += rg.userData.speed * dt;
                    rg.rotation.x = smoothPointerY * (0.14 + idx * 0.04);
                    rg.rotation.y = smoothPointerX * (0.18 + idx * 0.05);
                }
                const pulse = 1 + bass * (0.09 + idx * 0.025);
                rg.scale.setScalar(pulse);
            });
        }

        // 3. Act 02 — Lâm Đồng Peak & Skill Orbit Rings
        if (act2Group.visible) {
            const act2Local = THREE.MathUtils.clamp((smoothScrollProgress - 0.14) / 0.20, 0, 1);
            if (!reducedMotion) {
                peakMesh.rotation.y = elapsed * 0.08 + act2Local * 0.9;
                peakWire.rotation.y = peakMesh.rotation.y;
            }
            skillOrbitRings.forEach((og, idx) => {
                if (!reducedMotion) {
                    og.rotation.y += og.userData.speed * dt;
                }
                og.position.y = og.userData.baseY + (act2Local - 0.5) * (1.2 + idx * 0.65);
            });
        }

        // 4. Act 03 — Audio Constellation FFT reactivity
        if (act3Group.visible) {
            if (!reducedMotion) {
                act3Group.rotation.y = elapsed * 0.12 + mid * 0.35;
                audioCore.rotation.x = elapsed * 0.35;
                audioCore.rotation.z = elapsed * 0.22;
                audioCoreWire.rotation.y = -elapsed * 0.45;
            }
            const coreScale = 1 + bass * 0.52 + Math.sin(elapsed * 2.1) * 0.04;
            audioCore.scale.setScalar(coreScale);
            audioCoreWire.scale.setScalar(1 + mid * 0.42 + Math.sin(elapsed * 1.7) * 0.06);
            const emissiveScale = THREE.MathUtils.lerp(1.0, 0.38, themeBlend);
            coreMat.emissiveIntensity = (0.55 + bass * 1.35 + treble * 0.32) * emissiveScale;
            filamentMat.opacity = Math.min(0.85, THREE.MathUtils.lerp(0.28, 0.42, themeBlend) + (bass + mid) * 0.42);
            audioLight.intensity = (2.0 + bass * 3.5) * THREE.MathUtils.lerp(1.0, 0.5, themeBlend);

            const hasBands = Boolean(fft?.bands);
            for (let i = 0; i < nodeCount; i++) {
                const bandVal = hasBands ? fft.bands[i % 32] || 0 : 0;
                const idleBreath = reducedMotion ? 0 : Math.sin(elapsed * 1.4 + i * 0.45) * 0.08;
                const s = 0.85 + idleBreath + bandVal * 1.4;
                const p = nodePositions[i];
                const radialPush = 1 + bandVal * 0.16;
                nodeDummy.position.set(p.x * radialPush, p.y * radialPush, p.z * radialPush);
                nodeDummy.rotation.set(elapsed * 0.5 + i, elapsed * 0.4 + i, 0);
                nodeDummy.scale.setScalar(s);
                nodeDummy.updateMatrix();
                nodeMesh.setMatrixAt(i, nodeDummy.matrix);
            }
            nodeMesh.instanceMatrix.needsUpdate = true;
        }

        // 5. Act 04 — 3D Project Monoliths clean forward focus lift
        if (act4Group.visible) {
            const lightEmScale = THREE.MathUtils.lerp(1.0, 0.34, themeBlend);
            monoliths.forEach((m, idx) => {
                const u = m.userData;
                const targetFocus = idx === focusedMonolithIdx ? 1 : 0;
                u.hoverLerp += (targetFocus - u.hoverLerp) * Math.min(1, dt * 6.5);
                const h = u.hoverLerp;
                tmpLift.copy(u.forwardDir).multiplyScalar(h * 1.35);
                m.position.copy(u.basePos).add(tmpLift);
                m.position.y = (reducedMotion ? 0 : Math.sin(elapsed * 1.2 + idx * 1.4) * 0.16) + h * 0.32;
                u.railMat.emissiveIntensity = (0.55 + h * 1.2) * lightEmScale;
                u.screenMat.emissiveIntensity = THREE.MathUtils.lerp(0.24 + h * 0.30, 0.08 + h * 0.14, themeBlend);
            });
        }

        // 6. Act 05 — 4-Season Bonsai Island + X-Ray Wireframe + Delta Weather
        if (!isBonsaiInteractive && (smoothScrollProgress < 0.62 || smoothScrollProgress > 0.94)) {
            manualSeasonOverride = false;
        }
        if (act5Group.visible) {
            if (!manualSeasonOverride && !isBonsaiInteractive && smoothScrollProgress >= 0.70 && smoothScrollProgress <= 0.85) {
                const seasonT = THREE.MathUtils.clamp((smoothScrollProgress - 0.70) / 0.13, 0, 0.999);
                const autoSeason =
                    seasonT < 0.25 ? "spring" : seasonT < 0.50 ? "summer" : seasonT < 0.75 ? "autumn" : "winter";
                if (autoSeason !== currentSeason) applySeason(autoSeason, false);
            }

            const floatY = reducedMotion ? 0 : Math.sin(elapsed * 0.85) * 0.22;
            islandGroup.position.y = floatY;
            treeGroup.position.y = floatY;

            // Honor "Tự xoay" toggle in BOTH normal scroll view and interactive orbit mode!
            if (!isBonsaiInteractive && isAutoRotating && !reducedMotion) {
                const rotStep = 0.18 * dt;
                treeGroup.rotation.y += rotStep;
                islandGroup.rotation.y += rotStep;
            }

            bonsaiCrystals.forEach((c) => {
                if (!reducedMotion) {
                    c.userData.angle += c.userData.speed * dt;
                    c.rotation.x += 0.75 * dt;
                    c.rotation.y += 1.05 * dt;
                }
                c.position.x = Math.cos(c.userData.angle) * c.userData.dist;
                c.position.z = Math.sin(c.userData.angle) * c.userData.dist;
                c.position.y = -0.4 + Math.sin(elapsed * c.userData.bobSpeed + c.userData.bobOffset) * 0.38;
            });

            // GPU Wind Uniforms for InstancedMesh Foliage
            leafShaderUniforms.uWindTime.value = reducedMotion ? 0 : elapsed;
            leafShaderUniforms.uAudioBass.value = bass;

            // X-Ray Wireframe Hologram scan-plane blend
            const autoWinterXray =
                currentSeason === "winter" && !isXrayEnabled && smoothScrollProgress > 0.80 && smoothScrollProgress < 0.855
                    ? 0.38
                    : 0;
            const targetXray = isXrayEnabled ? 1.0 : autoWinterXray;
            xrayBlend += (targetXray - xrayBlend) * Math.min(1, dt * 4.5);

            const xrayActive = xrayBlend > 0.015;
            xrayTreeMesh.visible = xrayActive;
            xrayIslandWire.visible = xrayActive;
            leafXrayMesh.visible = xrayActive;
            scanRing.visible = xrayActive;

            // Toggle solid trunk/foliage transparency ONLY when X-Ray state flips (zero sorting bugs when off!)
            if (xrayActive !== solidBonsaiWasTransparent) {
                solidBonsaiWasTransparent = xrayActive;
                trunkMat.transparent = xrayActive;
                trunkMat.depthWrite = !xrayActive;
                trunkMat.needsUpdate = true;
                leafMat.transparent = xrayActive;
                leafMat.depthWrite = !xrayActive;
                leafMat.needsUpdate = true;
            }

            if (xrayActive) {
                xrayUniforms.uTime.value = elapsed;
                xrayUniforms.uOpacity.value = xrayBlend;
                const scanCycle = 0.5 + 0.5 * Math.sin(elapsed * 1.45);
                const scanY = -2.0 + scanCycle * 14.8;
                xrayUniforms.uScanY.value = scanY;
                scanRing.position.y = scanY;
                scanRingMat.opacity = xrayBlend * THREE.MathUtils.lerp(0.82, 0.72, themeBlend);
            }

            trunkMat.opacity = 1.0 - xrayBlend * 0.74;
            leafMat.opacity = 1.0 - xrayBlend * 0.68;

            // GPU Weather Particles (zero per-frame CPU Matrix4 rebuilds!)
            weatherUniforms.uWeatherTime.value = reducedMotion ? 0 : elapsed;
        }

        // 7. Act 06 — Twilight Coffee Horizon
        if (act6Group.visible) {
            steamUniforms.uTime.value = elapsed;
            if (!reducedMotion) {
                act6Group.rotation.y = Math.sin(elapsed * 0.35) * 0.18;
            }
        }

        if (!reducedMotion) {
            dustField.rotation.z = Math.sin(elapsed * 0.05) * 0.04;
        }

        // Render: Composer with selective Bloom on Ultra/Balanced, direct fast render on Eco
        if (currentQuality === "eco" || !composer) {
            renderer.render(scene, camera);
        } else {
            composer.render();
        }
    }

    function dispose() {
        if (isDisposed) return;
        isDisposed = true;

        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("resize", handleResize);
        window.removeEventListener("fot:themechange", handleThemeChange);
        canvas.removeEventListener("webglcontextlost", handleContextLost);
        canvas.removeEventListener("webglcontextrestored", handleContextRestored);

        orbitControls.enabled = false;
        orbitControls.dispose();
        canvas.classList.remove("interactive-3d");
        document.body.classList.remove("bonsai-interactive-mode");

        disposeComposer();

        const disposedGeos = new Set();
        const disposedMats = new Set();
        const disposedTexs = new Set();

        const disposeTexture = (tex) => {
            if (tex && tex.isTexture && !disposedTexs.has(tex)) {
                disposedTexs.add(tex);
                tex.dispose();
            }
        };

        const disposeMaterial = (mat) => {
            if (!mat || disposedMats.has(mat)) return;
            disposedMats.add(mat);
            for (const value of Object.values(mat)) {
                disposeTexture(value);
            }
            if (mat.uniforms) {
                for (const u of Object.values(mat.uniforms)) {
                    disposeTexture(u?.value);
                }
            }
            mat.dispose?.();
        };

        scene.traverse((obj) => {
            if (obj.geometry && !disposedGeos.has(obj.geometry)) {
                disposedGeos.add(obj.geometry);
                obj.geometry.dispose();
            }
            if (Array.isArray(obj.material)) {
                obj.material.forEach(disposeMaterial);
            } else if (obj.material) {
                disposeMaterial(obj.material);
            }
            if (obj.isInstancedMesh && typeof obj.dispose === "function") {
                obj.dispose();
            }
        });

        disposeTexture(softParticleTex);
        monolithTextures.forEach(disposeTexture);
        scene.clear();

        renderer.renderLists?.dispose?.();
        renderer.dispose();
    }

    return {
        tick,
        setScrollProgress(p) {
            targetScrollProgress = THREE.MathUtils.clamp(Number(p) || 0, 0, 1);
        },
        setTheme,
        setQuality(tier) {
            if (isDisposed) return;
            if (["ultra", "balanced", "eco"].includes(tier)) {
                applyQualitySettings(tier);
                window.dispatchEvent(new CustomEvent("fot:qualitychange", { detail: { quality: tier } }));
            }
        },
        getQuality: () => currentQuality,
        focusMonolith(idx) {
            if (idx >= 0 && idx < monoliths.length) focusedMonolithIdx = idx;
        },
        applySeason,
        getSeason: () => currentSeason,
        setXrayMode,
        isXrayEnabled: () => isXrayEnabled,
        setBonsaiInteractive,
        isBonsaiInteractive: () => isBonsaiInteractive,
        setBonsaiAutoRotate,
        isBonsaiAutoRotate: () => isAutoRotating,
        resetBonsaiView,
        applyHandOrbitDelta,
        getCameraZ: () => camera.position.z,
        getDebugState: () => ({
            targetScrollProgress,
            smoothScrollProgress,
            camX: camera.position.x,
            camY: camera.position.y,
            camZ: camera.position.z,
            fov: camera.fov,
            themeBlend,
            tickCount,
            hidden: document.hidden
        }),
        getStats: () => ({
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries
        }),
        dispose
    };
}

function createNoopWorld() {
    return {
        tick() {},
        setScrollProgress() {},
        setTheme() {},
        setQuality() {},
        getQuality: () => "eco",
        focusMonolith() {},
        applySeason() {},
        getSeason: () => "spring",
        setXrayMode() {},
        isXrayEnabled: () => false,
        setBonsaiInteractive() {},
        isBonsaiInteractive: () => false,
        setBonsaiAutoRotate() {},
        isBonsaiAutoRotate: () => false,
        resetBonsaiView() {},
        applyHandOrbitDelta() {},
        getCameraZ: () => 0,
        getDebugState: () => ({}),
        getStats: () => ({ calls: 0, triangles: 0, geometries: 0 }),
        dispose() {}
    };
}
