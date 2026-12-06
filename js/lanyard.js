import { gsap } from "gsap";

export function initLanyardBadge() {
    const wrapper = document.getElementById("hero-lanyard-wrapper");
    const pendulum = document.getElementById("lanyard-pendulum");
    const anchorPin = document.getElementById("lanyard-anchor-pin");
    const strap = document.getElementById("lanyardStrap");
    const card = document.getElementById("lanyard-card");
    const metallicFrame = card ? card.querySelector(".card-frame-shell") : null;
    const hardwareEl = pendulum ? pendulum.querySelector(".lanyard-hardware") : null;
    const holoCanvas = document.getElementById("lanyardHoloCanvas");
    const holoCtx = holoCanvas ? holoCanvas.getContext("2d") : null;

    if (!wrapper || !pendulum || !card) {
        return { triggerEntrance: () => {}, tick: () => {}, updateAnchor: () => {} };
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function measureBaseStrapLen() {
        if (strap && strap.offsetHeight >= 60) {
            return strap.offsetHeight;
        }
        return window.innerWidth <= 900 ? 190 : 260;
    }

    if (strap) {
        strap.style.transformOrigin = "top center";
    }

    let BASE_STRAP_LEN = measureBaseStrapLen();
    let currentStrapLen = BASE_STRAP_LEN;
    let targetStrapLen = BASE_STRAP_LEN;
    let prevStrapLen = BASE_STRAP_LEN;
    let strapVelocity = 0;

    let isDragging = false;
    let activePointerId = null;
    let captureTarget = null;
    let currentAngle = 0;
    let targetAngle = 0;
    let prevAngle = 0;
    let angularVelocity = 0;
    let secondaryAngle = 0;

    let tiltX = 0;
    let tiltY = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;
    let hoverTiltX = 0;
    let hoverTiltY = 0;
    let glareAngle = 125;
    let glarePos = 50;

    let anchorX = 0;
    let anchorY = 0;
    let wrapperScale = 1;
    let grabAngleOffset = 0;
    let grabStartLocalDist = BASE_STRAP_LEN;
    let grabStartStrapLen = BASE_STRAP_LEN;
    let pointerX = 0;
    let pointerY = 0;
    let mousePctX = 50;
    let mousePctY = 30;

    let isGyroActive = false;
    let targetGyroAngle = 0;
    let gyroPitch = 0;

    // Entrance offset applied on #lanyard-pendulum so we NEVER clobber CSS responsive
    // transform (scale / translateX) on #hero-lanyard-wrapper across breakpoints.
    const entranceState = { y: reducedMotion ? 0 : -340 };

    function handleOrientation(e) {
        if (e.gamma === null || e.gamma === undefined) return;
        isGyroActive = true;
        const clampedGamma = Math.max(-50, Math.min(50, e.gamma));
        targetGyroAngle = -clampedGamma * 0.85;
        const clampedBeta = Math.max(10, Math.min(80, e.beta || 45));
        gyroPitch = (clampedBeta - 45) * 0.35;
    }

    if (window.DeviceOrientationEvent) {
        if (typeof DeviceOrientationEvent.requestPermission === "function") {
            let permissionRequested = false;
            const reqPermission = () => {
                if (permissionRequested) return;
                permissionRequested = true;
                window.removeEventListener("touchstart", reqPermission);
                window.removeEventListener("click", reqPermission);
                DeviceOrientationEvent.requestPermission()
                    .then((res) => {
                        if (res === "granted") {
                            window.addEventListener("deviceorientation", handleOrientation, true);
                        }
                    })
                    .catch(() => {});
            };
            window.addEventListener("touchstart", reqPermission, { passive: true, once: true });
            window.addEventListener("click", reqPermission, { passive: true, once: true });
        } else {
            window.addEventListener("deviceorientation", handleOrientation, true);
        }
    }

    let isHeroVisible = true;
    if ("IntersectionObserver" in window) {
        const heroSection = document.getElementById("hero-section");
        if (heroSection) {
            const io = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        isHeroVisible = entry.isIntersecting;
                        if (!isHeroVisible) {
                            hoverTiltX = 0;
                            hoverTiltY = 0;
                        }
                    });
                },
                { threshold: 0.02 }
            );
            io.observe(heroSection);
        }
    }

    function updateAnchor() {
        const wRect = wrapper.getBoundingClientRect();
        const wLayout = wrapper.offsetWidth;
        if (wLayout > 0 && wRect.width > 0) {
            wrapperScale = Math.max(0.25, Math.min(2, wRect.width / wLayout));
        } else {
            wrapperScale = 1;
        }

        if (anchorPin) {
            const rect = anchorPin.getBoundingClientRect();
            anchorX = rect.left + rect.width * 0.5;
            anchorY = rect.top + rect.height * 0.5;
        } else {
            anchorX = wRect.left + wRect.width * 0.5;
            anchorY = wRect.top;
        }
    }

    // Procedural Holographic Iridescent Foil texture on live canvas (strictly Moss/Emerald/Teal hues)
    let lastHoloDraw = 0;
    function renderProceduralHoloFoil(nowMs, force = false) {
        if (!holoCtx || !holoCanvas) return;
        if (!force && nowMs - lastHoloDraw < 33) return;
        lastHoloDraw = nowMs;

        const w = holoCanvas.width;
        const h = holoCanvas.height;
        holoCtx.clearRect(0, 0, w, h);

        const rawShift = tiltY * 0.035 + currentAngle * 0.012 + nowMs * 0.00022;
        const shift = ((rawShift % 1) + 1) % 1;
        const gx0 = w * (0.1 + mousePctX * 0.004);
        const gy0 = h * (0.05 + mousePctY * 0.004);
        const grad = holoCtx.createLinearGradient(gx0, gy0, w - gx0, h - gy0);

        // Strictly stay within olive -> moss -> emerald -> cyan-teal range (88..198 deg, zero purple!)
        const c1 = `hsla(${(132 + shift * 34).toFixed(1)}, 90%, 60%, 0.34)`;
        const c2 = `hsla(${(156 + shift * 32).toFixed(1)}, 92%, 66%, 0.44)`;
        const c3 = `hsla(${(88 + shift * 36).toFixed(1)}, 86%, 58%, 0.28)`;
        const c4 = `hsla(${(172 + shift * 26).toFixed(1)}, 92%, 68%, 0.36)`;

        grad.addColorStop(0.0, "rgba(34, 197, 94, 0.0)");
        grad.addColorStop(0.24, c1);
        grad.addColorStop(0.46, c2);
        grad.addColorStop(0.68, c3);
        grad.addColorStop(0.86, c4);
        grad.addColorStop(1.0, "rgba(52, 211, 153, 0.0)");

        holoCtx.fillStyle = grad;
        holoCtx.fillRect(0, 0, w, h);

        // Micro-diffraction diagonal prism lines
        holoCtx.save();
        holoCtx.strokeStyle = "rgba(240, 253, 244, 0.14)";
        holoCtx.lineWidth = 1;
        const offset = (((glarePos * 2.2) % 14) + 14) % 14;
        for (let d = -h; d < w + h; d += 14) {
            holoCtx.beginPath();
            holoCtx.moveTo(d + offset, 0);
            holoCtx.lineTo(d - h * 0.65 + offset, h);
            holoCtx.stroke();
        }
        holoCtx.restore();

        // Specular highlight hotspot tracking pointer/tilt
        const sx = (mousePctX / 100) * w;
        const sy = (mousePctY / 100) * h;
        const spec = holoCtx.createRadialGradient(sx, sy, 4, sx, sy, w * 0.72);
        spec.addColorStop(0, "rgba(255, 255, 255, 0.34)");
        spec.addColorStop(0.32, "rgba(74, 222, 128, 0.14)");
        spec.addColorStop(1, "rgba(0, 0, 0, 0)");
        holoCtx.fillStyle = spec;
        holoCtx.fillRect(0, 0, w, h);
    }

    function applyTransforms() {
        if (Math.abs(entranceState.y) > 0.2) {
            pendulum.style.transform = `translate3d(0, ${entranceState.y.toFixed(1)}px, 0) rotate(${currentAngle.toFixed(2)}deg)`;
        } else {
            pendulum.style.transform = `rotate(${currentAngle.toFixed(2)}deg)`;
        }

        const scaleY = currentStrapLen / Math.max(1, BASE_STRAP_LEN);
        if (strap) {
            strap.style.transform = `scaleY(${scaleY.toFixed(4)})`;
        }
        const deltaY = (currentStrapLen - BASE_STRAP_LEN).toFixed(2);
        if (hardwareEl) {
            hardwareEl.style.transform = `translateY(${deltaY}px)`;
        }
        card.style.transform = `translateY(${deltaY}px) rotate(${secondaryAngle.toFixed(2)}deg)`;
        if (metallicFrame) {
            metallicFrame.style.transform = `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
        }

        card.style.setProperty("--glare-angle", `${glareAngle.toFixed(1)}deg`);
        card.style.setProperty("--glare-pos", `${glarePos.toFixed(1)}%`);
        card.style.setProperty("--glare-x", `${mousePctX.toFixed(1)}%`);
        card.style.setProperty("--glare-y", `${mousePctY.toFixed(1)}%`);
    }

    let hasLanyardEntered = false;

    if (reducedMotion) {
        wrapper.style.opacity = "1";
        hasLanyardEntered = true;
        updateAnchor();
        applyTransforms();
        renderProceduralHoloFoil(performance.now(), true);
    } else {
        wrapper.style.opacity = "0";
        applyTransforms();
    }

    function triggerEntrance() {
        if (hasLanyardEntered) return;
        hasLanyardEntered = true;

        BASE_STRAP_LEN = measureBaseStrapLen();
        currentStrapLen = BASE_STRAP_LEN * 0.88;
        targetStrapLen = BASE_STRAP_LEN;
        currentAngle = -12;
        angularVelocity = 78;
        strapVelocity = 190;

        gsap.to(wrapper, {
            opacity: 1,
            duration: 0.72,
            ease: "power2.out"
        });
        gsap.to(entranceState, {
            y: 0,
            duration: 0.92,
            ease: "power3.out",
            onComplete: updateAnchor
        });
    }

    function tick(timeSec, deltaMs) {
        if (!wrapper.isConnected || !isHeroVisible || !hasLanyardEntered || document.hidden) return;
        if (reducedMotion) return;

        const dtSec = Math.min((deltaMs || 16.67) / 1000, 0.05);
        const dtNorm = Math.min((deltaMs || 16.67) / 16.67, 2.5);
        const dragLerp = 1 - Math.exp(-32 * dtSec);
        const dragVelLerp = 1 - Math.pow(0.4, dtSec * 60);

        if (isDragging) {
            updateAnchor();
            const dx = pointerX - anchorX;
            const dy = pointerY - anchorY;
            const rawPointerAngle = Math.atan2(dx, Math.max(30 * wrapperScale, dy)) * (180 / Math.PI);
            const currentPointerAngle = -rawPointerAngle;
            const desiredAngle = currentPointerAngle + grabAngleOffset;

            targetAngle = Math.max(-84, Math.min(84, desiredAngle));
            prevAngle = currentAngle;
            currentAngle += (targetAngle - currentAngle) * dragLerp;

            const instVelocity = (currentAngle - prevAngle) / Math.max(0.004, dtSec);
            angularVelocity += (instVelocity - angularVelocity) * dragVelLerp;

            const localDist = Math.hypot(dx, dy) / Math.max(0.25, wrapperScale);
            const deltaDist = localDist - grabStartLocalDist;
            const minStrap = BASE_STRAP_LEN * 0.65;
            const maxStrap = BASE_STRAP_LEN * 1.72;
            const stretchFactor = deltaDist >= 0 ? 0.75 : 0.48;
            targetStrapLen = Math.max(minStrap, Math.min(maxStrap, grabStartStrapLen + deltaDist * stretchFactor));

            prevStrapLen = currentStrapLen;
            currentStrapLen += (targetStrapLen - currentStrapLen) * dragLerp;
            const instStrapVel = (currentStrapLen - prevStrapLen) / Math.max(0.004, dtSec);
            strapVelocity += (instStrapVel - strapVelocity) * dragVelLerp;

            targetTiltY = Math.max(-18, Math.min(18, -angularVelocity * 0.036));
            targetTiltX = Math.max(
                -12,
                Math.min(12, -Math.abs(angularVelocity) * 0.015 + (currentStrapLen - BASE_STRAP_LEN) * 0.045)
            );
        } else {
            // Sub-step pendulum + vertical strap spring for guaranteed stability at any refresh rate
            const subSteps = dtSec > 0.02 ? 2 : 1;
            const subDt = dtSec / subSteps;
            const subDamp = Math.pow(0.982, dtNorm / subSteps);
            const minStrap = BASE_STRAP_LEN * 0.6;
            const maxStrap = BASE_STRAP_LEN * 1.8;

            for (let s = 0; s < subSteps; s++) {
                const thetaRad = currentAngle * (Math.PI / 180);
                const effLength = Math.max(0.32, currentStrapLen / 500.0);
                const gConst = 9.81 / effLength;
                const gravityTorque = -Math.sin(thetaRad) * gConst * (180 / Math.PI) * 0.44;

                const gyroTorque = isGyroActive ? (targetGyroAngle - currentAngle) * 3.8 : 0;
                const ambientBreeze = Math.sin(timeSec * 1.5) * 1.4;
                const breezeTorque = (ambientBreeze - currentAngle) * (isGyroActive ? 0.6 : 2.6);

                angularVelocity += (gravityTorque + gyroTorque + breezeTorque) * subDt;
                angularVelocity *= subDamp;
                currentAngle = Math.max(-88, Math.min(88, currentAngle + angularVelocity * subDt));

                const springForce = -(currentStrapLen - BASE_STRAP_LEN) * 115.0;
                const dampingForce = -strapVelocity * 10.5;
                strapVelocity += (springForce + dampingForce) * subDt;
                currentStrapLen = Math.max(minStrap, Math.min(maxStrap, currentStrapLen + strapVelocity * subDt));
            }

            if (Math.abs(currentStrapLen - BASE_STRAP_LEN) < 0.25 && Math.abs(strapVelocity) < 0.5) {
                currentStrapLen = BASE_STRAP_LEN;
                strapVelocity = 0;
            }

            const swingTiltY = Math.max(-14, Math.min(14, -angularVelocity * 0.032));
            const swingTiltX = Math.max(-8, Math.min(8, -Math.abs(angularVelocity) * 0.014));

            if (isGyroActive) {
                targetTiltX = Math.max(-16, Math.min(16, swingTiltX + gyroPitch));
                targetTiltY = Math.max(-16, Math.min(16, swingTiltY + targetGyroAngle * 0.22));
            } else {
                targetTiltX = Math.max(-16, Math.min(16, swingTiltX + hoverTiltX));
                targetTiltY = Math.max(-16, Math.min(16, swingTiltY + hoverTiltY));
            }
        }

        const secLerp = 1 - Math.exp(-22 * dtSec);
        const tiltLerp = 1 - Math.exp(-11 * dtSec);

        const targetSecondary = Math.max(-16, Math.min(16, -angularVelocity * 0.013 - currentAngle * 0.11));
        secondaryAngle += (targetSecondary - secondaryAngle) * secLerp;

        tiltX += (targetTiltX - tiltX) * tiltLerp;
        tiltY += (targetTiltY - tiltY) * tiltLerp;

        const targetGlareAngle = 125 - currentAngle * 0.8 + tiltX * 0.6;
        glareAngle += (targetGlareAngle - glareAngle) * tiltLerp;

        const targetGlarePos = 50 - currentAngle * 1.2 + tiltY * 1.5;
        glarePos += (targetGlarePos - glarePos) * tiltLerp;

        applyTransforms();
        renderProceduralHoloFoil(performance.now());
    }

    window.addEventListener(
        "resize",
        () => {
            const newBase = measureBaseStrapLen();
            if (newBase !== BASE_STRAP_LEN) {
                const ratio = currentStrapLen / Math.max(1, BASE_STRAP_LEN);
                BASE_STRAP_LEN = newBase;
                currentStrapLen = isDragging ? BASE_STRAP_LEN * ratio : BASE_STRAP_LEN;
                targetStrapLen = BASE_STRAP_LEN;
            }
            updateAnchor();
            if (reducedMotion) applyTransforms();
        },
        { passive: true }
    );

    window.addEventListener(
        "scroll",
        () => {
            if (isHeroVisible) updateAnchor();
        },
        { passive: true }
    );

    function updatePointerGlareCoords(clientX, clientY) {
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return null;
        mousePctX = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
        mousePctY = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
        return rect;
    }

    window.addEventListener(
        "mousemove",
        (e) => {
            if (reducedMotion || !wrapper.isConnected || !isHeroVisible || window.innerWidth <= 900) return;
            const rect = updatePointerGlareCoords(e.clientX, e.clientY);
            if (!rect) return;

            const cardCenterX = rect.left + rect.width * 0.5;
            const cardCenterY = rect.top + rect.height * 0.5;
            const dx = e.clientX - cardCenterX;
            const dy = e.clientY - cardCenterY;
            const distance = Math.hypot(dx, dy);

            if (!isDragging && distance < 650) {
                hoverTiltX = Math.max(-12, Math.min(12, -dy * 0.024));
                hoverTiltY = Math.max(-12, Math.min(12, dx * 0.024));
            } else if (!isDragging) {
                hoverTiltX = 0;
                hoverTiltY = 0;
            }
        },
        { passive: true }
    );

    document.addEventListener("mouseleave", () => {
        hoverTiltX = 0;
        hoverTiltY = 0;
    });

    function onPointerDown(e) {
        if (reducedMotion) return;
        if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
        e.preventDefault();
        isDragging = true;
        activePointerId = e.pointerId;
        captureTarget = e.currentTarget;
        updateAnchor();

        pointerX = e.clientX;
        pointerY = e.clientY;
        updatePointerGlareCoords(pointerX, pointerY);

        const dx = pointerX - anchorX;
        const dy = pointerY - anchorY;
        const rawPointerAngle = Math.atan2(dx, Math.max(30 * wrapperScale, dy)) * (180 / Math.PI);
        const currentPointerAngle = -rawPointerAngle;

        grabAngleOffset = currentAngle - currentPointerAngle;
        grabStartLocalDist = Math.hypot(dx, dy) / Math.max(0.25, wrapperScale);
        grabStartStrapLen = currentStrapLen;

        targetAngle = currentAngle;
        prevAngle = currentAngle;
        angularVelocity = 0;

        prevStrapLen = currentStrapLen;
        targetStrapLen = currentStrapLen;
        strapVelocity = 0;

        if (captureTarget && typeof captureTarget.setPointerCapture === "function") {
            try {
                captureTarget.setPointerCapture(e.pointerId);
            } catch (_) {}
        }
    }

    function onPointerMove(e) {
        if (!isDragging) return;
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        pointerX = e.clientX;
        pointerY = e.clientY;
        updatePointerGlareCoords(pointerX, pointerY);
    }

    function releasePointer(e) {
        if (!isDragging) return;
        if (e && e.pointerId !== undefined && activePointerId !== null && e.pointerId !== activePointerId) return;
        isDragging = false;
        if (captureTarget && typeof captureTarget.releasePointerCapture === "function" && activePointerId !== null) {
            try {
                captureTarget.releasePointerCapture(activePointerId);
            } catch (_) {}
        }
        activePointerId = null;
        captureTarget = null;
        angularVelocity = Math.max(-520, Math.min(520, angularVelocity));
        strapVelocity = Math.max(-460, Math.min(460, strapVelocity));
    }

    card.addEventListener("pointerdown", onPointerDown);
    if (strap) strap.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", releasePointer);
    window.addEventListener("pointercancel", releasePointer);
    window.addEventListener("blur", releasePointer);

    return {
        triggerEntrance,
        tick,
        updateAnchor
    };
}
