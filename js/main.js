import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { actsConfig, projectsData } from "../data.js";
import { createAudioEngine } from "./audio-engine.js";
import { createWorld3D } from "./world-3d.js";
import { initLanyardBadge } from "./lanyard.js";
import { initHandGestureController } from "./hand-controller.js";
import { initCommandPalette } from "./command-palette.js";
import {
    initCvViewerModal,
    initDonateAndContact,
    initInteractiveCardTilt,
    initIntroAndHeroEntrance,
    initLabArchiveDrawer,
    initTelemetryHud,
    initThemeController
} from "./ui-interactions.js";

gsap.registerPlugin(ScrollTrigger);

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function isGestureModalOpen() {
    const el = document.getElementById("treeGestureModal");
    return Boolean(el && (el.classList.contains("open") || el.style.display === "flex"));
}

function hasActiveOverlayLock() {
    return Boolean(
        document.querySelector("#commandPaletteModal.open, #cvViewerModal.open, #playerPanel.open, #labArchiveDrawer.open") ||
        isGestureModalOpen()
    );
}

function initProjectsMonolithUI(world3D, scrollToTarget) {
    const cardsHost = document.getElementById("monolithCardsGrid");
    const activeNumEl = document.getElementById("monolithActiveNum");
    const activeBadgeEl = document.getElementById("monolithActiveBadge");
    const activeTitleEl = document.getElementById("monolithActiveTitle");
    const activeSubEl = document.getElementById("monolithActiveSub");
    const activeDescEl = document.getElementById("monolithActiveDesc");
    const activeHighlightsEl = document.getElementById("monolithActiveHighlights");
    const activeTagsEl = document.getElementById("monolithActiveTags");
    const activeImageEl = document.getElementById("monolithActivePreviewImg");
    const activePrimaryBtn = document.getElementById("monolithActivePrimaryBtn");
    const activeGithubBtn = document.getElementById("monolithActiveGithubBtn");

    if (!cardsHost) return { setActiveProject: () => {}, getCurrentIndex: () => 0 };

    cardsHost.innerHTML = projectsData
        .map(
            (p, idx) => `
            <button type="button" class="monolith-selector-card ${idx === 0 ? "active" : ""}" data-project-idx="${idx}" aria-pressed="${idx === 0 ? "true" : "false"}">
                <div class="monolith-thumb-wrap">
                    <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy">
                    <span class="monolith-thumb-num">${escapeHtml(p.number)}</span>
                </div>
                <div class="monolith-thumb-info">
                    <span class="monolith-thumb-badge">${escapeHtml(p.badge)}</span>
                    <strong class="monolith-thumb-title">${escapeHtml(p.shortTitle)}</strong>
                </div>
            </button>
        `
        )
        .join("");

    let currentIdx = -1;
    let onUserSelectProject = null;
    const preloadedImages = [];
    projectsData.forEach((p) => {
        if (p?.image) {
            const img = new Image();
            img.src = p.image;
            preloadedImages.push(img);
        }
    });

    function setActiveProject(idx, { fromUser = false } = {}) {
        const clamped = Math.max(0, Math.min(projectsData.length - 1, idx));
        if (clamped !== currentIdx) {
            currentIdx = clamped;
            const p = projectsData[clamped];

            world3D?.focusMonolith(clamped);

            cardsHost.querySelectorAll(".monolith-selector-card").forEach((card, i) => {
                const isActive = i === clamped;
                card.classList.toggle("active", isActive);
                card.setAttribute("aria-pressed", String(isActive));
            });

            if (activeNumEl) activeNumEl.textContent = p.number;
            if (activeBadgeEl) activeBadgeEl.textContent = p.badge;
            if (activeTitleEl) activeTitleEl.textContent = p.title;
            if (activeSubEl) activeSubEl.textContent = p.subtitle;
            if (activeDescEl) activeDescEl.textContent = p.description;
            if (activeImageEl) {
                activeImageEl.src = p.image;
                activeImageEl.alt = p.title;
            }
            if (activeHighlightsEl) {
                activeHighlightsEl.innerHTML = p.highlights
                    .map((h) => `<li><i class="fas fa-check-circle"></i><span>${escapeHtml(h)}</span></li>`)
                    .join("");
            }
            if (activeTagsEl) {
                activeTagsEl.innerHTML = p.tags.map((t) => `<span>${escapeHtml(t)}</span>`).join("");
            }
            if (activePrimaryBtn) {
                activePrimaryBtn.href = p.demoUrl;
                activePrimaryBtn.innerHTML = `<i class="fas ${p.isInternal ? "fa-cube" : "fa-external-link-alt"}"></i> <span>${escapeHtml(p.ctaLabel)}</span>`;
                if (p.isInternal) {
                    activePrimaryBtn.removeAttribute("target");
                    activePrimaryBtn.removeAttribute("rel");
                    activePrimaryBtn.dataset.internalJump = p.demoUrl;
                } else {
                    activePrimaryBtn.setAttribute("target", "_blank");
                    activePrimaryBtn.setAttribute("rel", "noopener noreferrer");
                    delete activePrimaryBtn.dataset.internalJump;
                }
            }
            if (activeGithubBtn) {
                activeGithubBtn.href = p.githubUrl;
            }
        }

        if (fromUser && typeof onUserSelectProject === "function") {
            onUserSelectProject(clamped);
        }
    }

    // Intentional click/keyboard selection only (no passive mouseenter hijack during scroll)
    cardsHost.querySelectorAll(".monolith-selector-card").forEach((card) => {
        const idx = parseInt(card.getAttribute("data-project-idx"), 10);
        card.addEventListener("click", () => setActiveProject(idx, { fromUser: true }));
    });

    if (activePrimaryBtn) {
        activePrimaryBtn.addEventListener("click", (e) => {
            const jump = activePrimaryBtn.dataset.internalJump;
            if (jump && jump.startsWith("#")) {
                e.preventDefault();
                scrollToTarget(jump);
            }
        });
    }

    setActiveProject(0);
    return {
        setActiveProject,
        getCurrentIndex: () => Math.max(0, currentIdx),
        setUserSelectHandler: (fn) => {
            onUserSelectProject = typeof fn === "function" ? fn : null;
        }
    };
}

function initBonsaiControls(world3D, lenis, handController, getSectionScrollTop, syncLenisScrollLock) {
    const seasonBtns = document.querySelectorAll(".season-btn");
    const rotateBtn = document.getElementById("treeRotateToggleBtn");
    const resetBtn = document.getElementById("treeResetBtn");
    const xrayBtn = document.getElementById("treeXrayToggleBtn");
    const exploreBtn = document.getElementById("treeExploreToggleBtn");
    const exitExploreBtn = document.getElementById("exitInteractive3dBtn");
    const treeSection = document.getElementById("tree-3d-section");

    function syncSeasonButtons(season) {
        seasonBtns.forEach((btn) => {
            const isActive = btn.getAttribute("data-season") === season;
            btn.classList.toggle("active", isActive);
            btn.setAttribute("aria-pressed", String(isActive));
        });
    }

    seasonBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const season = btn.getAttribute("data-season");
            if (season) world3D.applySeason(season, true);
        });
    });
    window.addEventListener("fot:seasonchange", (e) => {
        if (e.detail?.season) syncSeasonButtons(e.detail.season);
    });

    if (rotateBtn) {
        rotateBtn.addEventListener("click", () => {
            const next = !world3D.isBonsaiAutoRotate();
            world3D.setBonsaiAutoRotate(next);
            rotateBtn.classList.toggle("active", next);
            rotateBtn.setAttribute("aria-pressed", String(next));
            rotateBtn.innerHTML = next
                ? '<i class="fas fa-sync-alt fa-spin"></i> <span>Tự xoay</span>'
                : '<i class="fas fa-play"></i> <span>Tự xoay</span>';
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener("click", () => {
            world3D.resetBonsaiView();
        });
    }

    function syncXrayUi(enabled) {
        if (!xrayBtn) return;
        xrayBtn.classList.toggle("active", enabled);
        xrayBtn.setAttribute("aria-pressed", String(enabled));
    }
    if (xrayBtn) {
        xrayBtn.addEventListener("click", () => {
            world3D.setXrayMode(!world3D.isXrayEnabled());
        });
    }
    window.addEventListener("fot:xraychange", (e) => syncXrayUi(Boolean(e.detail?.enabled)));

    function syncInteractiveUi(enabled) {
        if (exploreBtn) {
            exploreBtn.classList.toggle("active", enabled);
            exploreBtn.setAttribute("aria-pressed", String(enabled));
            exploreBtn.innerHTML = enabled
                ? '<i class="fas fa-lock-open"></i> <span>Đang Tương Tác</span>'
                : '<i class="fas fa-up-down-left-right"></i> <span>Tương Tác Tự Do</span>';
        }
        if (exitExploreBtn) {
            exitExploreBtn.style.display = enabled ? "inline-flex" : "none";
        }

        if (enabled && treeSection) {
            // If Free Explore was activated while scrolled away (e.g. via Ctrl+K), bring Act 05 into view first
            const rect = treeSection.getBoundingClientRect();
            if (rect.top > window.innerHeight * 0.4 || rect.bottom < window.innerHeight * 0.5) {
                const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
                const targetY = Math.min(maxScroll, getSectionScrollTop(treeSection) + 4);
                if (lenis) {
                    lenis.scrollTo(targetY, { immediate: true, force: true });
                } else {
                    window.scrollTo({ top: targetY, behavior: "auto" });
                }
            }
        }

        document.documentElement.classList.toggle("bonsai-scroll-locked", enabled);
        // Pause/resume Lenis scroll hijacking while respecting any open modals or drawers
        syncLenisScrollLock();
    }

    if (exploreBtn) {
        exploreBtn.addEventListener("click", () => {
            const next = !world3D.isBonsaiInteractive();
            if (!next && handController?.isActive()) {
                handController.stopCamera();
            }
            world3D.setBonsaiInteractive(next);
        });
    }

    if (exitExploreBtn) {
        exitExploreBtn.addEventListener("click", () => {
            if (handController?.isActive()) handController.stopCamera();
            world3D.setBonsaiInteractive(false);
        });
    }

    window.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        // Lowest Escape priority: defer to Command Palette, Gesture Guide, CV Modal, Music Drawer & Lab Drawer
        if (hasActiveOverlayLock()) return;
        if (world3D.isBonsaiInteractive() || handController?.isActive()) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (handController?.isActive()) handController.stopCamera();
            if (world3D.isBonsaiInteractive()) world3D.setBonsaiInteractive(false);
        }
    });

    window.addEventListener("fot:bonsaiinteractive", (e) => syncInteractiveUi(Boolean(e.detail?.enabled)));
}

function bootPortfolioExperience() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 1. Unified 3D World Stage
    const world3D = createWorld3D("webgl-stage");

    // 2. Lenis Smooth Scroll synced to GSAP ScrollTrigger
    let lenis = null;
    if (!reducedMotion) {
        lenis = new Lenis({
            duration: 1.1,
            easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
            orientation: "vertical",
            gestureOrientation: "vertical",
            smoothWheel: true,
            wheelMultiplier: 0.95,
            touchMultiplier: 1.5
        });
        lenis.on("scroll", ScrollTrigger.update);
    }

    let handController = null;
    let lenisLocked = false;

    function syncLenisScrollLock() {
        const hasOverlay = hasActiveOverlayLock();
        const shouldLock = hasOverlay || world3D.isBonsaiInteractive();
        document.documentElement.classList.toggle("overlay-scroll-locked", hasOverlay);
        document.body.classList.toggle("overlay-scroll-locked", hasOverlay);
        if (!lenis) {
            lenisLocked = shouldLock;
            return;
        }
        if (shouldLock && !lenisLocked) {
            lenis.stop();
            lenisLocked = true;
        } else if (!shouldLock && lenisLocked) {
            lenis.start();
            lenis.resize();
            lenisLocked = false;
        }
    }
    window.addEventListener("fot:overlaychange", syncLenisScrollLock);

    function getSectionScrollTop(el) {
        if (!el) return 0;
        const anchor = el.parentElement?.classList.contains("pin-spacer") ? el.parentElement : el;
        let top = 0;
        let node = anchor;
        while (node) {
            top += node.offsetTop || 0;
            node = node.offsetParent;
        }
        return top;
    }

    const revealEls = Array.from(document.querySelectorAll(".reveal-element, .reveal-left, .reveal-right"));

    function revealVisibleElements() {
        const vh = window.innerHeight || 900;
        revealEls.forEach((el) => {
            if (el.classList.contains("revealed")) return;
            const rect = el.getBoundingClientRect();
            if (rect.top < vh + 60 && rect.bottom > -120) {
                el.classList.add("revealed");
            }
        });
    }

    function scrollToTarget(selector, opts = {}) {
        const el = typeof selector === "string" ? document.querySelector(selector) : selector;
        if (!el) return;

        window.dispatchEvent(new CustomEvent("fot:navigate", { detail: { target: el } }));

        // Release Camera AI & Bonsai Free Explore lock before navigating
        if (handController?.isActive()) {
            handController.stopCamera();
        }
        if (world3D.isBonsaiInteractive()) {
            world3D.setBonsaiInteractive(false);
        }

        recalibrateSectionOffsets();
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const rawTargetY = getSectionScrollTop(el);
        // Nudge non-zero section targets +4px past exact knot boundary to prevent -0.5px rounding into previous Act
        const targetY = rawTargetY > 0 ? Math.min(maxScroll, rawTargetY + 4) : 0;
        const immediate = Boolean(opts.immediate) || reducedMotion;

        if (lenis) {
            if (!hasActiveOverlayLock()) {
                lenis.start();
                lenisLocked = false;
            }
            lenis.resize();
            lenis.scrollTo(targetY, {
                duration: immediate ? 0 : 1.05,
                immediate,
                force: true
            });
        } else {
            window.scrollTo({ top: targetY, behavior: immediate ? "auto" : "smooth" });
        }

        if (immediate) {
            syncGlobalScroll(targetY, { immediate: true });
        }

        // Ensure jumped-to elements never remain unrevealed
        setTimeout(revealVisibleElements, immediate ? 40 : 450);
    }

    // 3. Lanyard Badge + Theme Toggle + Core Non-Overlay UI
    const lanyard = initLanyardBadge();
    const themeController = initThemeController(world3D);
    initDonateAndContact();
    initInteractiveCardTilt();
    const telemetry = initTelemetryHud({ world3D, scrollToTarget });
    const monolithUI = initProjectsMonolithUI(world3D, scrollToTarget);

    // 4. Overlay & Interactive Controllers — registered strictly in Escape priority order:
    //    Command Palette > Gesture Guide > CV Modal > Music Drawer > Lab Archive Drawer > Bonsai / Camera AI
    let audioEngine = null;
    let cvModal = null;
    let labDrawer = null;

    const commandPalette = initCommandPalette({
        scrollToTarget,
        audioEngine: {
            openDrawer: () => audioEngine?.openDrawer(),
            closeDrawer: () => audioEngine?.closeDrawer(),
            toggleDrawer: () => audioEngine?.toggleDrawer(),
            playTrackByIndex: (idx) => audioEngine?.playTrackByIndex(idx)
        },
        world3D,
        uiActions: {
            openCvModal: () => cvModal?.openCvModal(),
            openLabDrawer: () => labDrawer?.openLabDrawer(),
            triggerThemeToggle: () => themeController.toggleTheme()
        }
    });

    handController = initHandGestureController(world3D);
    cvModal = initCvViewerModal();
    audioEngine = createAudioEngine();
    labDrawer = initLabArchiveDrawer();
    initBonsaiControls(world3D, lenis, handController, getSectionScrollTop, syncLenisScrollLock);

    // Keep Lenis lock and pending Command Palette timers synced when #treeGestureModal toggles
    const gestureModalEl = document.getElementById("treeGestureModal");
    if (gestureModalEl && "MutationObserver" in window) {
        const gestureMo = new MutationObserver(() => {
            syncLenisScrollLock();
            if (isGestureModalOpen()) {
                commandPalette.cancelPendingBonsaiInteractive();
            }
        });
        gestureMo.observe(gestureModalEl, { attributes: true, attributeFilter: ["style", "class"] });
    }

    // 10. Smooth anchor navigation for header, brand, scroll indicator & internal links
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener("click", (e) => {
            const href = link.getAttribute("href");
            if (href && href.length > 1) {
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    scrollToTarget(target);
                }
            }
        });
    });

    const scrollDownHint = document.querySelector(".scroll-vertical-indicator");
    if (scrollDownHint) {
        scrollDownHint.addEventListener("click", () => scrollToTarget("#about-section"));
    }

    // 11. GSAP ScrollTrigger Choreography
    const header = document.getElementById("main-header");
    const heroPortraitStage = document.getElementById("heroPortraitStage");
    const circleWrapper = document.getElementById("avatarCircleWrapper");
    const morphScrub = lenis ? true : 0.2;

    // Hero -> About Portrait Morph on #heroPortraitStage (zero conflict with #heroCutoutImg intro timeline!)
    if (!reducedMotion && heroPortraitStage && circleWrapper) {
        gsap.to(heroPortraitStage, {
            scale: 0.62,
            y: 64,
            opacity: 0,
            ease: "none",
            immediateRender: false,
            scrollTrigger: {
                trigger: "#hero-section",
                start: "top top",
                end: "bottom top",
                scrub: morphScrub
            }
        });

        gsap.fromTo(
            circleWrapper,
            { scale: 0.82, opacity: 0.2 },
            {
                scale: 1,
                opacity: 1,
                ease: "none",
                scrollTrigger: {
                    trigger: "#about-section",
                    start: "top 92%",
                    end: "top 28%",
                    scrub: morphScrub
                }
            }
        );
    }

    // Act 04: Smart Pinned Project Monolith Sweep
    // Pins cleanly on desktop when the section fits the viewport; falls back to smooth non-pinned sweep on mobile/short windows so bottom CTAs are never clipped!
    let projectsScrollTrigger = null;
    let currentPinState = null;
    let lastScrollProjectBucket = -1;
    let manualSelectHold = null;

    function computeProjectBucket(progress, activeBucket) {
        const count = projectsData.length;
        const scaled = progress * count;
        const raw = Math.min(count - 1, Math.max(0, Math.floor(scaled)));
        if (activeBucket < 0 || raw === activeBucket) return raw;
        const hysteresis = 0.06;
        if (raw > activeBucket && scaled < activeBucket + 1 + hysteresis) {
            return activeBucket;
        }
        if (raw < activeBucket && scaled > activeBucket - hysteresis) {
            return activeBucket;
        }
        return raw;
    }

    function computeShouldPinProjects() {
        if (reducedMotion || window.innerWidth <= 960 || window.innerHeight < 640) return false;
        const el = document.getElementById("projects-section");
        if (!el) return false;
        const naturalHeight = Math.max(el.scrollHeight, el.offsetHeight);
        return naturalHeight <= window.innerHeight + 60;
    }

    function setupProjectsScrollTrigger(forceRebuild = false) {
        const projPinTarget = document.getElementById("projects-section");
        if (!projPinTarget || reducedMotion) return;

        const shouldPin = computeShouldPinProjects();
        if (!forceRebuild && projectsScrollTrigger && currentPinState === shouldPin) return;

        if (projectsScrollTrigger) {
            projectsScrollTrigger.kill(true);
            projectsScrollTrigger = null;
        }

        // Re-measure cleanly after unpinning if needed
        const verifiedPin = computeShouldPinProjects();
        currentPinState = verifiedPin;
        lastScrollProjectBucket = Math.max(0, monolithUI.getCurrentIndex());

        projectsScrollTrigger = ScrollTrigger.create({
            trigger: projPinTarget,
            start: verifiedPin ? "top top" : "top 65%",
            end: verifiedPin ? "+=155%" : "bottom 35%",
            pin: verifiedPin,
            pinSpacing: verifiedPin,
            anticipatePin: verifiedPin ? 1 : 0,
            invalidateOnRefresh: true,
            onLeaveBack: () => {
                if (!manualSelectHold) {
                    lastScrollProjectBucket = 0;
                    monolithUI.setActiveProject(0);
                }
            },
            onUpdate: (self) => {
                if (manualSelectHold) {
                    const expired = performance.now() > manualSelectHold.until;
                    const movedFar = Math.abs(self.progress - manualSelectHold.progressAtClick) > 0.14;
                    if (!expired && !movedFar) {
                        return;
                    }
                    manualSelectHold = null;
                }
                const bucket = computeProjectBucket(self.progress, lastScrollProjectBucket);
                if (bucket !== lastScrollProjectBucket) {
                    lastScrollProjectBucket = bucket;
                    monolithUI.setActiveProject(bucket);
                }
            }
        });
    }

    monolithUI.setUserSelectHandler((idx) => {
        if (projectsScrollTrigger && projectsScrollTrigger.isActive && currentPinState) {
            const sliceCenter = (idx + 0.5) / projectsData.length;
            const targetScroll =
                projectsScrollTrigger.start +
                (projectsScrollTrigger.end - projectsScrollTrigger.start) * sliceCenter;
            lastScrollProjectBucket = idx;
            manualSelectHold = {
                idx,
                progressAtClick: sliceCenter,
                until: performance.now() + 900
            };
            if (lenis && !hasActiveOverlayLock()) {
                lenis.scrollTo(targetScroll, { duration: 0.65 });
            } else {
                window.scrollTo({ top: targetScroll, behavior: "smooth" });
            }
        } else if (projectsScrollTrigger) {
            lastScrollProjectBucket = idx;
            manualSelectHold = {
                idx,
                progressAtClick: projectsScrollTrigger.progress,
                until: performance.now() + 1800
            };
        }
    });

    setupProjectsScrollTrigger(true);

    // Dynamic DOM-calibrated piecewise-linear scroll mapper so each section top aligns
    // with its exact Act range & 3D Camera Rail checkpoint (even when Act 04 is pinned!)
    let sectionKnots = [];

    function recalibrateSectionOffsets() {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        // Reserve real scroll span for Act 06 so 0.88 -> 1.00 never collapses into a 0px jump at maxScroll
        const minTailSpan = Math.min(window.innerHeight * 0.42, 340);
        const knots = [];
        for (let i = 0; i < actsConfig.length; i++) {
            const el = document.getElementById(actsConfig[i].id);
            const rawTop = el ? getSectionScrollTop(el) : maxScroll * actsConfig[i].range[0];
            const clampedY = Math.max(0, Math.min(maxScroll, rawTop));
            const prevY = knots.length > 0 ? knots[knots.length - 1].y + 1 : 0;
            const isLastAct = i === actsConfig.length - 1;
            const upperBound = isLastAct ? Math.max(prevY, maxScroll - minTailSpan) : maxScroll;
            knots.push({
                y: i === 0 ? 0 : Math.min(upperBound, Math.max(prevY, clampedY)),
                p: actsConfig[i].range[0]
            });
        }
        knots.push({ y: maxScroll, p: 1.0 });
        sectionKnots = knots;
    }

    function computeCalibratedScrollProgress(scrollY) {
        if (sectionKnots.length < 2) recalibrateSectionOffsets();
        const y = Math.max(0, scrollY);
        const last = sectionKnots[sectionKnots.length - 1];
        if (y >= last.y - 3) return 1.0;
        // Snap sub-pixel / 3px landing tolerance directly onto the exact section knot so nav never shows previous Act
        for (let i = sectionKnots.length - 2; i >= 1; i--) {
            if (y >= sectionKnots[i].y - 3 && y < sectionKnots[i].y) {
                return sectionKnots[i].p;
            }
        }
        for (let i = 0; i < sectionKnots.length - 1; i++) {
            const a = sectionKnots[i];
            const b = sectionKnots[i + 1];
            if (y >= a.y && y <= b.y) {
                const span = Math.max(1, b.y - a.y);
                const frac = (y - a.y) / span;
                return Math.max(0, Math.min(1, a.p + (b.p - a.p) * frac));
            }
        }
        return 0;
    }

    function computeUiActiveProgress(scrollY) {
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const focalOffset = Math.round(window.innerHeight * 0.28);
        const uiProbeY = scrollY <= 2 ? 0 : Math.min(maxScroll, scrollY + focalOffset);
        return computeCalibratedScrollProgress(uiProbeY);
    }

    function syncGlobalScroll(scrollY = window.scrollY, opts = {}) {
        const progress = computeCalibratedScrollProgress(scrollY);
        const uiProgress = computeUiActiveProgress(scrollY);
        world3D.setScrollProgress(progress, opts);
        telemetry.updateTelemetry(progress, world3D.getCameraZ(), uiProgress);
        if (header) header.classList.toggle("scrolled", scrollY > 45);
    }

    recalibrateSectionOffsets();
    syncGlobalScroll(window.scrollY);

    ScrollTrigger.addEventListener("refresh", () => {
        recalibrateSectionOffsets();
        if (lenis) lenis.resize();
        syncGlobalScroll(window.scrollY);
    });

    ScrollTrigger.create({
        start: 0,
        end: "max",
        refreshPriority: -1,
        onUpdate: () => syncGlobalScroll(window.scrollY)
    });

    window.addEventListener(
        "scroll",
        () => syncGlobalScroll(window.scrollY),
        { passive: true }
    );

    let resizeTimer = null;
    window.addEventListener(
        "resize",
        () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                setupProjectsScrollTrigger(false);
                ScrollTrigger.refresh();
                recalibrateSectionOffsets();
                if (lenis) lenis.resize();
                syncGlobalScroll(window.scrollY);
                revealVisibleElements();
            }, 160);
        },
        { passive: true }
    );

    // Track dynamic layout height shifts (e.g. toggling Donate QR codes or web font swap)
    const pageContent = document.getElementById("page-content");
    if (pageContent && "ResizeObserver" in window) {
        let roTimer = null;
        let isRefreshingFromRO = false;
        let lastContentHeight = Math.round(pageContent.getBoundingClientRect().height);
        const ro = new ResizeObserver(() => {
            if (isRefreshingFromRO) return;
            // Skip mid-pin refreshes when Act 04 is pinned to prevent scroll bounce/jitter
            if (projectsScrollTrigger && currentPinState && projectsScrollTrigger.isActive) return;
            const nextHeight = Math.round(pageContent.getBoundingClientRect().height);
            if (Math.abs(nextHeight - lastContentHeight) < 8) return;
            if (roTimer) clearTimeout(roTimer);
            roTimer = setTimeout(() => {
                roTimer = null;
                isRefreshingFromRO = true;
                try {
                    setupProjectsScrollTrigger(false);
                    ScrollTrigger.refresh();
                    recalibrateSectionOffsets();
                    if (lenis) lenis.resize();
                    syncGlobalScroll(window.scrollY);
                } finally {
                    lastContentHeight = Math.round(pageContent.getBoundingClientRect().height);
                    requestAnimationFrame(() => {
                        lastContentHeight = Math.round(pageContent.getBoundingClientRect().height);
                        isRefreshingFromRO = false;
                    });
                }
            }, 180);
        });
        ro.observe(pageContent);
    }

    // Scroll reveal animations for section elements
    if (reducedMotion) {
        revealEls.forEach((el) => el.classList.add("revealed"));
    } else if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("revealed");
                        io.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.01, rootMargin: "60px 0px -10px 0px" }
        );
        revealEls.forEach((el) => io.observe(el));
        revealVisibleElements();
    } else {
        revealEls.forEach((el) => el.classList.add("revealed"));
    }

    // 12. Single Master Animation Ticker (Lenis + Audio FFT + Lanyard + Unified 3D World)
    let lastProgress = 0;
    let simTimeMs = 0;
    let lastTelemetryTs = -100;
    let isPageHidden = document.hidden;
    let resumeClampNextFrame = false;

    document.addEventListener("visibilitychange", () => {
        isPageHidden = document.hidden;
        if (isPageHidden) {
            if (typeof gsap.ticker.sleep === "function") gsap.ticker.sleep();
        } else {
            resumeClampNextFrame = true;
            lastTelemetryTs = -100;
            if (typeof gsap.ticker.wake === "function") gsap.ticker.wake();
        }
    });

    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add((timeSec, deltaMs) => {
        if (isPageHidden || document.hidden) return;

        const rawDtSec = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs / 1000 : 1 / 60;
        const clampedDtSec = resumeClampNextFrame ? 1 / 60 : Math.min(rawDtSec, 0.05);
        const clampedDeltaMs = clampedDtSec * 1000;
        resumeClampNextFrame = false;
        simTimeMs += clampedDeltaMs;

        if (lenis) lenis.raf(simTimeMs);
        const fft = audioEngine.updateFFT(clampedDtSec);
        lanyard.tick(simTimeMs / 1000, clampedDeltaMs);
        world3D.tick(clampedDeltaMs, fft);
        if (simTimeMs - lastTelemetryTs > 90) {
            lastTelemetryTs = simTimeMs;
            lastProgress = computeCalibratedScrollProgress(window.scrollY);
            telemetry.updateTelemetry(lastProgress, world3D.getCameraZ(), computeUiActiveProgress(window.scrollY));
        }
    });

    // 13. Intro Splash + Hero Entrance
    initIntroAndHeroEntrance({
        onStartAudio: (fromUserGesture = true) => audioEngine.startBackgroundMusic(fromUserGesture),
        onTriggerLanyard: () => lanyard.triggerEntrance()
    });

    // Expose clean diagnostic handle for browser verification & DevTools inspection
    window.__LAKEFOT_APP__ = {
        world3D,
        audioEngine,
        scrollToTarget,
        openCvModal: () => cvModal.openCvModal(),
        openLabDrawer: () => labDrawer.openLabDrawer(),
        toggleTheme: () => themeController.toggleTheme()
    };

    // Refresh ScrollTrigger & pin evaluation once fonts and images settle
    const settleLayout = () => {
        setupProjectsScrollTrigger(false);
        ScrollTrigger.refresh();
        recalibrateSectionOffsets();
        syncGlobalScroll(window.scrollY);
        revealVisibleElements();
    };
    window.addEventListener("load", settleLayout, { once: true });
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(settleLayout).catch(() => {});
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPortfolioExperience, { once: true });
} else {
    bootPortfolioExperience();
}
