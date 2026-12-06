import { gsap } from "gsap";
import { actsConfig, heroTaglines, labArchiveProjects, profileKnowledge } from "../data.js";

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

function syncBodyModalLock() {
    const anyModalOpen = Boolean(
        document.querySelector("#commandPaletteModal.open, #cvViewerModal.open") ||
        isGestureModalOpen()
    );
    document.body.classList.toggle("modal-open", anyModalOpen);
    window.dispatchEvent(new CustomEvent("fot:overlaychange"));
}

const graphemeSegmenter =
    typeof Intl !== "undefined" && typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter("vi", { granularity: "grapheme" })
        : null;

function splitVisualChars(str) {
    const text = String(str ?? "");
    if (graphemeSegmenter) {
        return Array.from(graphemeSegmenter.segment(text), (seg) => seg.segment);
    }
    return Array.from(text);
}

export function prepareHeroTitleChars() {
    const title = document.getElementById("hero-title");
    if (!title || title.dataset.charsPrepared === "true") return;

    const text = (title.getAttribute("aria-label") || title.textContent || "").trim();
    if (!text) return;
    if (!title.getAttribute("aria-label")) title.setAttribute("aria-label", text);
    title.textContent = "";
    title.style.opacity = "1";
    title.dataset.charsPrepared = "true";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    [...text].forEach((char, i) => {
        const span = document.createElement("span");
        span.className = "char";
        span.setAttribute("aria-hidden", "true");
        span.textContent = char === " " ? "\u00A0" : char;
        if (reducedMotion) {
            span.style.opacity = "1";
            span.style.transform = "none";
        } else {
            span.style.animationDelay = `${(0.06 + i * 0.025).toFixed(3)}s`;
        }
        title.appendChild(span);
    });
}

let activeTypewriterTimer = null;
let activeTypewriterToken = 0;

export function startTypewriter(elementId = "hero-tagline") {
    const el = document.getElementById(elementId);
    if (!el || !heroTaglines.length) return;

    // Clean up any previous typewriter loop so duplicate timers can never race
    if (activeTypewriterTimer !== null) {
        clearTimeout(activeTypewriterTimer);
        activeTypewriterTimer = null;
    }
    const myToken = ++activeTypewriterToken;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
        el.textContent = heroTaglines[0];
        return;
    }

    const tokenizedTaglines = heroTaglines.map((line) => splitVisualChars(line));
    let textIndex = 0;
    let charIndex = 0;
    let isDeleting = false;

    function type() {
        if (myToken !== activeTypewriterToken || !el.isConnected) return;

        if (document.hidden) {
            activeTypewriterTimer = setTimeout(type, 500);
            return;
        }

        const chars = tokenizedTaglines[textIndex] || [];
        charIndex += isDeleting ? -1 : 1;
        charIndex = Math.max(0, Math.min(chars.length, charIndex));

        el.textContent = chars.slice(0, charIndex).join("");
        const cursor = document.createElement("span");
        cursor.className = "typewriter-cursor";
        el.appendChild(cursor);

        let nextDelay = isDeleting ? 24 : 46;
        if (!isDeleting && charIndex === chars.length) {
            nextDelay = 2400;
            isDeleting = true;
        } else if (isDeleting && charIndex === 0) {
            isDeleting = false;
            textIndex = (textIndex + 1) % tokenizedTaglines.length;
            nextDelay = 300;
        }
        activeTypewriterTimer = setTimeout(type, nextDelay);
    }

    activeTypewriterTimer = setTimeout(type, 320);
}

export function initIntroAndHeroEntrance({ onStartAudio, onTriggerLanyard }) {
    const introOverlay = document.getElementById("intro-overlay");
    const pageContent = document.getElementById("page-content");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (pageContent) {
        pageContent.classList.remove("hidden");
        pageContent.style.opacity = "1";
    }

    prepareHeroTitleChars();

    let hasPlayedHero = false;
    function playHeroEntrance() {
        if (hasPlayedHero) return;
        hasPlayedHero = true;

        const title = document.getElementById("hero-title");
        if (title) title.classList.add("reveal-chars");
        try {
            if (typeof onTriggerLanyard === "function") onTriggerLanyard();
        } catch (_) {}

        if (!reducedMotion) {
            const header = document.getElementById("main-header");
            const marquee = document.querySelector(".hero-marquee-wrapper");
            const heroCutout = document.getElementById("heroCutoutImg");
            const statusPill = document.querySelector(".hero-status-pill");
            const accentText = document.querySelector(".vertical-accent-text");
            const socialLinks = document.querySelector(".hero-social-links");
            const scrollHint = document.querySelector(".hero-bottom-right");

            const tl = gsap.timeline();
            if (marquee) tl.fromTo(marquee, { opacity: 0 }, { opacity: 1, duration: 0.8, ease: "power2.out", clearProps: "opacity" }, 0);

            // Only animate heroCutout entrance when at the top of the page, and never overwrite
            // main.js's ScrollTrigger portrait morph if the user scrolls mid-entrance!
            if (heroCutout && window.scrollY < 30) {
                const cutoutTween = gsap.fromTo(
                    heroCutout,
                    { y: 24, scale: 0.95, opacity: 0 },
                    {
                        y: 0,
                        scale: 1,
                        opacity: 1,
                        duration: 0.78,
                        delay: 0.04,
                        ease: "expo.out",
                        overwrite: false,
                        clearProps: "transform,opacity"
                    }
                );
                const abortCutoutOnScroll = () => {
                    if (window.scrollY >= 24) {
                        cutoutTween.kill();
                        gsap.set(heroCutout, { clearProps: "transform,opacity" });
                        window.removeEventListener("scroll", abortCutoutOnScroll);
                    }
                };
                window.addEventListener("scroll", abortCutoutOnScroll, { passive: true });
                cutoutTween.eventCallback("onComplete", () => {
                    window.removeEventListener("scroll", abortCutoutOnScroll);
                });
            }

            if (header) tl.fromTo(header, { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.65, ease: "expo.out", clearProps: "transform,opacity" }, 0.06);
            if (statusPill) tl.fromTo(statusPill, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" }, 0.1);
            if (accentText) tl.fromTo(accentText, { y: 14, opacity: 0 }, { y: 0, opacity: 0.72, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" }, 0.12);
            if (socialLinks) tl.fromTo(socialLinks, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" }, 0.18);
            if (scrollHint) tl.fromTo(scrollHint, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" }, 0.22);
        }

        startTypewriter("hero-tagline");
    }

    if (!introOverlay || reducedMotion) {
        if (introOverlay) introOverlay.remove();
        window.__introFinished = true;
        window.dispatchEvent(new CustomEvent("intro:finished"));
        playHeroEntrance();
        try {
            if (typeof onStartAudio === "function") onStartAudio(false);
        } catch (_) {}
        return;
    }

    let hasTransitioned = false;
    let autoDismissTimer = null;

    function onIntroPointerGesture() {
        finishStartup(true);
    }

    function onIntroKeydown(e) {
        if (hasTransitioned) return;
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
            e.preventDefault();
            finishStartup(e.key !== "Escape");
        }
    }

    function finishStartup(fromUserGesture = false) {
        if (hasTransitioned) return;
        hasTransitioned = true;

        if (autoDismissTimer !== null) {
            clearTimeout(autoDismissTimer);
            autoDismissTimer = null;
        }
        window.removeEventListener("keydown", onIntroKeydown);
        introOverlay.removeEventListener("pointerdown", onIntroPointerGesture);
        introOverlay.removeEventListener("click", onIntroPointerGesture);

        try {
            if (typeof onStartAudio === "function") onStartAudio(Boolean(fromUserGesture));
        } catch (_) {}

        introOverlay.style.pointerEvents = "none";
        introOverlay.classList.add("fade-out");
        playHeroEntrance();

        setTimeout(() => {
            if (introOverlay && introOverlay.parentNode) introOverlay.remove();
            window.__introFinished = true;
            window.dispatchEvent(new CustomEvent("intro:finished"));
        }, 420);
    }

    introOverlay.addEventListener("pointerdown", onIntroPointerGesture);
    introOverlay.addEventListener("click", onIntroPointerGesture);
    window.addEventListener("keydown", onIntroKeydown);
    autoDismissTimer = setTimeout(() => finishStartup(false), 520);
}

export function initThemeController(world3D) {
    const themeBtn = document.getElementById("themeToggleBtn");
    let isTransitioning = false;

    function readStoredTheme() {
        try {
            return localStorage.getItem("fot_theme") === "light";
        } catch (_) {
            return document.documentElement.classList.contains("light-theme");
        }
    }

    function syncThemeButtonUi(isLight) {
        if (!themeBtn) return;
        themeBtn.setAttribute("aria-pressed", String(isLight));
        themeBtn.setAttribute("aria-label", isLight ? "Chuyển sang giao diện Tối (Forest Obsidian)" : "Chuyển sang giao diện Sáng (Mist Celadon)");
        themeBtn.setAttribute("title", isLight ? "Chuyển sang chế độ Tối (Đồng bộ 3D)" : "Chuyển sang chế độ Sáng (Đồng bộ 3D)");
    }

    const initialLight = readStoredTheme();
    document.documentElement.classList.toggle("light-theme", initialLight);
    document.body.classList.toggle("light-theme", initialLight);
    syncThemeButtonUi(initialLight);
    world3D?.setTheme(initialLight);

    function applyThemeDom(willBeLight) {
        document.documentElement.classList.toggle("light-theme", willBeLight);
        document.body.classList.toggle("light-theme", willBeLight);
        syncThemeButtonUi(willBeLight);
        try {
            localStorage.setItem("fot_theme", willBeLight ? "light" : "dark");
        } catch (_) {}
        world3D?.setTheme(willBeLight);
        window.dispatchEvent(new CustomEvent("fot:themechange", { detail: { isLight: willBeLight } }));
    }

    function toggleTheme() {
        if (isTransitioning) return;
        const willBeLight = !document.documentElement.classList.contains("light-theme");
        isTransitioning = true;

        if (themeBtn && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            gsap.fromTo(
                themeBtn,
                { rotate: willBeLight ? -90 : 90 },
                { rotate: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" }
            );
        }

        const rect = themeBtn ? themeBtn.getBoundingClientRect() : { left: window.innerWidth - 60, top: 32, width: 32, height: 32 };
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

        if (typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden) {
            document.documentElement.classList.add("theme-transitioning");
            let unlockTimer = null;
            let released = false;
            const releaseLock = () => {
                if (released) return;
                released = true;
                if (unlockTimer !== null) {
                    clearTimeout(unlockTimer);
                    unlockTimer = null;
                }
                document.documentElement.classList.remove("theme-transitioning");
                isTransitioning = false;
            };
            // Guarantee theme toggle can never deadlock if ViewTransition stalls or aborts,
            // while giving slow GPUs/SwiftShader enough headroom to complete the circular wipe
            unlockTimer = setTimeout(releaseLock, 1500);

            let transition;
            try {
                transition = document.startViewTransition(() => applyThemeDom(willBeLight));
            } catch {
                releaseLock();
                applyThemeDom(willBeLight);
                return;
            }

            transition.ready
                .then(() => {
                    document.documentElement.animate(
                        {
                            clipPath: willBeLight
                                ? [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`]
                                : [`circle(${endRadius}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`]
                        },
                        {
                            duration: 500,
                            easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                            fill: "forwards",
                            pseudoElement: willBeLight ? "::view-transition-new(root)" : "::view-transition-old(root)"
                        }
                    );
                })
                .catch(() => {});

            transition.finished.catch(() => {}).finally(releaseLock);
        } else {
            applyThemeDom(willBeLight);
            isTransitioning = false;
        }
    }

    if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

    return { toggleTheme };
}

export function initCvViewerModal() {
    const modal = document.getElementById("cvViewerModal");
    const backdrop = document.getElementById("cvModalBackdrop");
    const closeBtn = document.getElementById("closeCvModalBtn");
    const frame = document.getElementById("cvPdfFrame");
    const openTriggers = document.querySelectorAll("[data-open-cv-modal]");
    let previousFocusEl = null;

    if (modal) {
        modal.setAttribute("data-lenis-prevent", "");
    }

    function openCvModal(e) {
        if (e) e.preventDefault();
        if (!modal) {
            window.open(profileKnowledge.cvPath, "_blank", "noopener,noreferrer");
            return;
        }
        previousFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (frame && !frame.getAttribute("src")) {
            frame.setAttribute("src", `${profileKnowledge.cvPath}#toolbar=1&navpanes=0`);
        }
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        syncBodyModalLock();
        setTimeout(() => closeBtn?.focus(), 40);
    }

    function closeCvModal() {
        if (!modal || !modal.classList.contains("open")) return;
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
        syncBodyModalLock();
        if (previousFocusEl && previousFocusEl.isConnected) {
            previousFocusEl.focus();
        }
        previousFocusEl = null;
    }

    openTriggers.forEach((el) => el.addEventListener("click", openCvModal));
    if (backdrop) backdrop.addEventListener("click", closeCvModal);
    if (closeBtn) closeBtn.addEventListener("click", closeCvModal);
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal && modal.classList.contains("open")) {
            // Defer to higher-priority overlays: Command Palette > Gesture Guide
            if (document.querySelector("#commandPaletteModal.open") || isGestureModalOpen()) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            closeCvModal();
        }
    });

    return { openCvModal, closeCvModal };
}

export function initLabArchiveDrawer() {
    const drawer = document.getElementById("labArchiveDrawer");
    const backdrop = document.getElementById("labArchiveBackdrop");
    const closeBtn = document.getElementById("closeLabArchiveBtn");
    const listEl = document.getElementById("labArchiveList");
    const openBtns = document.querySelectorAll("[data-open-lab-archive]");
    let previousFocusEl = null;

    if (drawer) {
        drawer.setAttribute("data-lenis-prevent", "");
        drawer.setAttribute("aria-hidden", "true");
    }

    if (listEl) {
        listEl.innerHTML = labArchiveProjects
            .map(
                (p, i) => `
                <article class="lab-archive-card">
                    <div class="lab-card-top">
                        <span class="lab-card-icon"><i class="fas ${escapeHtml(p.icon)}" aria-hidden="true"></i></span>
                        <span class="lab-card-tag">${escapeHtml(p.tag)}</span>
                        <span class="lab-card-index">LAB-0${i + 1}</span>
                    </div>
                    <h4 class="lab-card-title">${escapeHtml(p.name)}</h4>
                    <p class="lab-card-desc">${escapeHtml(p.description)}</p>
                    <div class="lab-card-actions">
                        <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" class="panel-action-btn primary">
                            <i class="fas fa-external-link-alt" aria-hidden="true"></i> <span>Mở Live</span>
                        </a>
                        <a href="${escapeHtml(p.repo)}" target="_blank" rel="noopener noreferrer" class="panel-action-btn secondary">
                            <i class="fab fa-github" aria-hidden="true"></i> <span>GitHub</span>
                        </a>
                    </div>
                </article>
            `
            )
            .join("");
    }

    function openLabDrawer() {
        if (!drawer) return;
        window.dispatchEvent(new CustomEvent("fot:draweropen", { detail: { id: "labArchiveDrawer" } }));
        previousFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        drawer.classList.add("open");
        drawer.setAttribute("aria-hidden", "false");
        if (backdrop) backdrop.classList.add("open");
        window.dispatchEvent(new CustomEvent("fot:overlaychange"));
        setTimeout(() => closeBtn?.focus(), 40);
    }

    function closeLabDrawer() {
        if (!drawer || !drawer.classList.contains("open")) return;
        drawer.classList.remove("open");
        drawer.setAttribute("aria-hidden", "true");
        if (backdrop) backdrop.classList.remove("open");
        window.dispatchEvent(new CustomEvent("fot:overlaychange"));
        if (previousFocusEl && previousFocusEl.isConnected) {
            previousFocusEl.focus();
        }
        previousFocusEl = null;
    }

    window.addEventListener("fot:draweropen", (e) => {
        if (e.detail?.id !== "labArchiveDrawer" && drawer && drawer.classList.contains("open")) {
            closeLabDrawer();
        }
    });

    openBtns.forEach((btn) => btn.addEventListener("click", openLabDrawer));
    if (closeBtn) closeBtn.addEventListener("click", closeLabDrawer);
    if (backdrop) backdrop.addEventListener("click", closeLabDrawer);
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && drawer && drawer.classList.contains("open")) {
            // Defer to higher-priority overlays: Command Palette > Gesture Guide > CV Modal > Music Drawer
            if (
                document.querySelector("#commandPaletteModal.open, #cvViewerModal.open, #playerPanel.open") ||
                isGestureModalOpen()
            ) {
                return;
            }
            e.preventDefault();
            e.stopImmediatePropagation();
            closeLabDrawer();
        }
    });

    return { openLabDrawer, closeLabDrawer };
}

export function initDonateAndContact() {
    // QR toggle buttons
    document.querySelectorAll(".toggle-qr-btn").forEach((btn) => {
        btn.setAttribute("aria-expanded", "false");
        btn.addEventListener("click", () => {
            const targetId = btn.dataset.qrTarget;
            const qr = targetId ? document.getElementById(targetId) : null;
            if (!qr) return;
            const willShow = qr.classList.contains("hidden");
            qr.classList.toggle("hidden", !willShow);
            btn.textContent = willShow ? "Ẩn QR" : "Hiện QR";
            btn.setAttribute("aria-expanded", String(willShow));
        });
    });

    const notifTimers = new WeakMap();
    function showNotification(notifEl, customMessage = null, durationMs = 2400) {
        if (!notifEl) return;
        const prevTimer = notifTimers.get(notifEl);
        if (prevTimer) clearTimeout(prevTimer);

        if (typeof customMessage === "string") {
            notifEl.textContent = customMessage;
        }
        notifEl.classList.add("show");
        notifEl.style.display = "block";
        const timer = setTimeout(() => {
            notifEl.classList.remove("show");
            notifEl.style.display = "none";
            notifTimers.delete(notifEl);
        }, durationMs);
        notifTimers.set(notifEl, timer);
    }

    function copyText(text, notifEl, customMessage = null) {
        if (!text) return;
        const onSuccess = () => showNotification(notifEl, customMessage, 2400);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy(text, onSuccess));
        } else {
            fallbackCopy(text, onSuccess);
        }
    }

    function fallbackCopy(text, cb) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        try {
            if (document.execCommand("copy")) cb();
        } catch (_) {}
        document.body.removeChild(ta);
    }

    const momoBtn = document.getElementById("copyMomoNumberBtn");
    const momoNum = document.getElementById("momoNumber");
    const momoNotif = document.getElementById("copyMomoNotification");
    if (momoBtn && momoNum) {
        momoBtn.addEventListener("click", () => copyText(momoNum.textContent.trim(), momoNotif));
    }

    const bankBtn = document.getElementById("copyAccountNumberBtn");
    const bankNum = document.getElementById("accountNumber");
    const bankNotif = document.getElementById("copyNotification");
    if (bankBtn && bankNum) {
        bankBtn.addEventListener("click", () => copyText(bankNum.textContent.trim(), bankNotif));
    }

    // Quick Contact Form (mailto + 1-click copy fallback)
    const quickForm = document.getElementById("quickContactForm");
    const quickStatus = document.getElementById("quickContactStatus");
    const copyEmailBtn = document.getElementById("copyEmailDirectBtn");

    if (copyEmailBtn) {
        copyEmailBtn.addEventListener("click", () => {
            copyText(profileKnowledge.email, quickStatus, `✓ Đã sao chép email ${profileKnowledge.email}!`);
        });
    }

    if (quickForm) {
        quickForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const senderInput = document.getElementById("contactSenderName");
            const msgInput = document.getElementById("contactMessageBody");
            const sender = senderInput?.value.trim() || "Khách ghé thăm Portfolio";
            const msg = msgInput?.value.trim() || "";
            if (!msg) {
                showNotification(quickStatus, "Vui lòng nhập lời nhắn ngắn trước khi gửi.", 2600);
                msgInput?.focus();
                return;
            }
            const subject = encodeURIComponent(`[Lake Fot Portfolio] Lời nhắn từ ${sender}`);
            const body = encodeURIComponent(`Xin chào Hồ Tiến Phát,\n\n${msg}\n\n— ${sender}`);
            window.location.href = `mailto:${profileKnowledge.email}?subject=${subject}&body=${body}`;
            showNotification(quickStatus, "✓ Đã mở ứng dụng gửi email của bạn!", 3600);
            quickForm.reset();
        });
    }

    // Current copyright year
    const yearEl = document.getElementById("currentYear");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

export function initTelemetryHud({ world3D, scrollToTarget }) {
    const hud = document.getElementById("telemetryHud");
    const actCodeEl = document.getElementById("telemetryActCode");
    const actNameEl = document.getElementById("telemetryActName");
    const zReadoutEl = document.getElementById("telemetryZDepth");
    const progressFill = document.getElementById("telemetryProgressFill");
    const dotsWrap = document.getElementById("telemetryDots");
    const qualityBtn = document.getElementById("qualityCycleBtn");
    const qualityLabel = document.getElementById("qualityCycleLabel");

    let dotNodes = [];
    if (dotsWrap) {
        dotsWrap.innerHTML = actsConfig
            .map(
                (act, idx) => `
                <button type="button" class="telemetry-dot ${idx === 0 ? "active" : ""}" data-act-target="#${act.id}" title="Hồi ${act.code}: ${act.name}" aria-label="Đi tới Hồi ${act.code}: ${act.name}" aria-current="${idx === 0 ? "location" : "false"}">
                    <span class="telemetry-dot-pip"></span>
                    <span class="telemetry-dot-label">${act.code} · ${act.name}</span>
                </button>
            `
            )
            .join("");

        dotNodes = Array.from(dotsWrap.querySelectorAll(".telemetry-dot"));
        dotNodes.forEach((dot) => {
            dot.addEventListener("click", () => {
                const target = dot.getAttribute("data-act-target");
                if (target) scrollToTarget(target);
            });
        });
    }

    const headerNav = document.querySelector(".header-nav");
    const navLinkNodes = Array.from(document.querySelectorAll(".header-nav .nav-link"));
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let navReassertTimer = null;
    let navScrollIdleTimer = null;

    function getActiveNavLinkForIndex(idx) {
        if (idx < 0 || !actsConfig[idx]) return null;
        const targetHref = `#${actsConfig[idx].id}`;
        for (let i = 0; i < navLinkNodes.length; i++) {
            if (navLinkNodes[i].getAttribute("href") === targetHref) {
                return navLinkNodes[i];
            }
        }
        return null;
    }

    function computeCenteredNavLeft(activeLink) {
        if (!headerNav || !activeLink) return 0;
        const maxScrollLeft = Math.max(0, headerNav.scrollWidth - headerNav.clientWidth);
        if (maxScrollLeft <= 2) return 0;
        let linkContentLeft;
        if (activeLink.offsetParent === headerNav) {
            linkContentLeft = activeLink.offsetLeft;
        } else if (activeLink.offsetParent && activeLink.offsetParent === headerNav.offsetParent) {
            linkContentLeft = activeLink.offsetLeft - headerNav.offsetLeft;
        } else {
            linkContentLeft =
                headerNav.scrollLeft +
                (activeLink.getBoundingClientRect().left - headerNav.getBoundingClientRect().left);
        }
        const rawTarget = linkContentLeft - (headerNav.clientWidth - activeLink.offsetWidth) * 0.5;
        return Math.max(0, Math.min(maxScrollLeft, Math.round(rawTarget)));
    }

    function centerActiveNavLink(activeLink, instant = false) {
        if (!headerNav || !activeLink || window.innerWidth > 900) return;
        const maxScrollLeft = headerNav.scrollWidth - headerNav.clientWidth;
        if (maxScrollLeft <= 2) return;

        const targetLeft = computeCenteredNavLeft(activeLink);
        const useInstant = instant || reducedMotion;

        if (useInstant) {
            headerNav.scrollLeft = targetLeft;
        } else {
            headerNav.scrollTo({ left: targetLeft, behavior: "smooth" });
        }

        // Re-assert once after 200ms in case a concurrent smooth scroll or layout settle cancelled it
        if (navReassertTimer !== null) clearTimeout(navReassertTimer);
        navReassertTimer = setTimeout(() => {
            navReassertTimer = null;
            if (!headerNav || window.innerWidth > 900) return;
            const currentLink = getActiveNavLinkForIndex(lastActiveIndex);
            if (!currentLink) return;
            const settledTarget = computeCenteredNavLeft(currentLink);
            const navRect = headerNav.getBoundingClientRect();
            const linkRect = currentLink.getBoundingClientRect();
            const isClipped = linkRect.left < navRect.left + 4 || linkRect.right > navRect.right - 4;
            if (isClipped || Math.abs(headerNav.scrollLeft - settledTarget) > 3) {
                headerNav.scrollLeft = settledTarget;
            }
        }, 200);
    }

    const tiers = ["ultra", "balanced", "eco"];
    function syncQualityBadge(tier) {
        if (qualityLabel) qualityLabel.textContent = tier.toUpperCase();
        if (qualityBtn) qualityBtn.dataset.quality = tier;
    }
    syncQualityBadge(world3D?.getQuality() || "balanced");

    if (qualityBtn && world3D) {
        qualityBtn.addEventListener("click", () => {
            const cur = world3D.getQuality();
            const next = tiers[(tiers.indexOf(cur) + 1) % tiers.length];
            world3D.setQuality(next);
            syncQualityBadge(next);
        });
    }
    window.addEventListener("fot:qualitychange", (e) => {
        if (e.detail?.quality) syncQualityBadge(e.detail.quality);
    });

    let lastActiveIndex = -1;
    let lastZText = "";
    let lastFillPct = "";

    function updateTelemetry(progress, cameraZ, activeProgress = progress) {
        const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
        const activeClamped = Math.max(0, Math.min(1, Number(activeProgress ?? progress) || 0));
        let activeIndex = 0;
        for (let i = 0; i < actsConfig.length; i++) {
            const [minP, maxP] = actsConfig[i].range;
            if (activeClamped >= minP && (activeClamped < maxP || i === actsConfig.length - 1)) {
                activeIndex = i;
                break;
            }
        }

        if (activeIndex !== lastActiveIndex) {
            const prevActiveIndex = lastActiveIndex;
            lastActiveIndex = activeIndex;
            const act = actsConfig[activeIndex];
            if (actCodeEl) actCodeEl.textContent = act.code;
            if (actNameEl) actNameEl.textContent = act.name;

            for (let i = 0; i < dotNodes.length; i++) {
                const isAct = i === activeIndex;
                dotNodes[i].classList.toggle("active", isAct);
                dotNodes[i].setAttribute("aria-current", isAct ? "location" : "false");
            }

            const targetHref = `#${act.id}`;
            let activeNavLink = null;
            for (let i = 0; i < navLinkNodes.length; i++) {
                const isAct = navLinkNodes[i].getAttribute("href") === targetHref;
                navLinkNodes[i].classList.toggle("active", isAct);
                if (isAct) {
                    navLinkNodes[i].setAttribute("aria-current", "location");
                    activeNavLink = navLinkNodes[i];
                } else {
                    navLinkNodes[i].removeAttribute("aria-current");
                }
            }
            if (activeNavLink) {
                const isMultiActJump = prevActiveIndex < 0 || Math.abs(activeIndex - prevActiveIndex) > 1;
                centerActiveNavLink(activeNavLink, isMultiActJump);
            }
        }

        if (zReadoutEl && Number.isFinite(cameraZ)) {
            const zText = `Z ${cameraZ >= 0 ? "+" : ""}${cameraZ.toFixed(1)}m`;
            if (zText !== lastZText) {
                lastZText = zText;
                zReadoutEl.textContent = zText;
            }
        }
        if (progressFill) {
            const fillPct = `${(clamped * 100).toFixed(1)}%`;
            if (fillPct !== lastFillPct) {
                lastFillPct = fillPct;
                progressFill.style.height = fillPct;
            }
        }
    }

    window.addEventListener(
        "scroll",
        () => {
            if (window.innerWidth > 900) return;
            if (navScrollIdleTimer !== null) clearTimeout(navScrollIdleTimer);
            navScrollIdleTimer = setTimeout(() => {
                navScrollIdleTimer = null;
                const activeLink = getActiveNavLinkForIndex(lastActiveIndex);
                if (activeLink) centerActiveNavLink(activeLink, true);
            }, 120);
        },
        { passive: true }
    );

    window.addEventListener(
        "resize",
        () => {
            const activeLink = getActiveNavLinkForIndex(lastActiveIndex);
            if (activeLink) centerActiveNavLink(activeLink, true);
        },
        { passive: true }
    );

    if (document.fonts && typeof document.fonts.ready?.then === "function") {
        document.fonts.ready.then(() => {
            const activeLink = getActiveNavLinkForIndex(lastActiveIndex);
            if (activeLink) centerActiveNavLink(activeLink, true);
        });
    }

    return { updateTelemetry, hud };
}

export function initInteractiveCardTilt() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.querySelectorAll(".bento-card").forEach((card) => {
        card.addEventListener(
            "mousemove",
            (e) => {
                if (window.innerWidth <= 900) return;
                const rect = card.getBoundingClientRect();
                const rx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                const ry = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                card.style.setProperty("--mouse-x", `${rx.toFixed(1)}%`);
                card.style.setProperty("--mouse-y", `${ry.toFixed(1)}%`);
            },
            { passive: true }
        );
    });
}
