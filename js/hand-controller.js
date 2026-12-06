function syncBodyModalLock() {
    const anyModalOpen = Boolean(
        document.querySelector("#commandPaletteModal.open, #cvViewerModal.open, #treeGestureModal.open") ||
        (document.getElementById("treeGestureModal")?.style.display === "flex")
    );
    document.body.classList.toggle("modal-open", anyModalOpen);
}

export function initHandGestureController(world3D) {
    const cameraBtn = document.getElementById("treeCameraBtn");
    const stopBtn = document.getElementById("treeStopCamBtn");
    const guideBtn = document.getElementById("treeGestureGuideBtn");
    const rotateBtn = document.getElementById("treeRotateToggleBtn");
    const feedbackEl = document.getElementById("treeGestureFeedback");
    const feedbackText = document.getElementById("treeGestureText");
    const pipWrapper = document.getElementById("treePipWrapper");
    const pipVideo = document.getElementById("treePipVideo");
    const pipCanvas = document.getElementById("treePipCanvas");
    const pipDot = document.getElementById("pipHandDot");
    const guideModal = document.getElementById("treeGestureModal");
    const closeModalBtn = document.getElementById("closeGestureModalBtn");
    const modalBackdrop = document.getElementById("gestureModalBackdrop");

    if (!cameraBtn) {
        return { startCamera: () => {}, stopCamera: () => {}, isActive: () => false };
    }

    if (guideModal) {
        guideModal.setAttribute("data-lenis-prevent", "");
        guideModal.setAttribute("aria-hidden", "true");
    }

    const MEDIAPIPE_HANDS_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240";
    const HAND_CONNECTIONS = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16],
        [13, 17], [17, 18], [18, 19], [19, 20],
        [0, 17]
    ];

    let mediaStream = null;
    let handsDetector = null;
    let isTracking = false;
    let isStarting = false;
    let startSessionId = 0;
    let isProcessing = false;
    let lastProcessTime = 0;
    let lastHandResultTime = 0;
    let consecutiveInferErrors = 0;
    let animLoopId = null;
    let lastSeasonSwitchTime = 0;
    let feedbackTimeout = null;
    let mediaPipeLoadPromise = null;
    let engagedInteractiveByCamera = false;
    let prevAutoRotateState = null;
    let previousGuideFocus = null;
    const INFER_INTERVAL = 66;
    const MAX_CONSECUTIVE_INFER_ERRORS = 5;

    const procCanvas = document.createElement("canvas");
    procCanvas.width = 240;
    procCanvas.height = 180;
    const procCtx = procCanvas.getContext("2d", { willReadFrequently: true });

    function syncRotateBtnUi(enabled) {
        if (!rotateBtn) return;
        const active = Boolean(enabled);
        rotateBtn.classList.toggle("active", active);
        rotateBtn.setAttribute("aria-pressed", String(active));
        rotateBtn.innerHTML = active
            ? '<i class="fas fa-sync-alt fa-spin" aria-hidden="true"></i> <span>Tự xoay</span>'
            : '<i class="fas fa-play" aria-hidden="true"></i> <span>Tự xoay</span>';
    }

    function openGuideModal() {
        if (!guideModal) return;
        previousGuideFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        guideModal.classList.add("open");
        guideModal.style.display = "flex";
        guideModal.setAttribute("aria-hidden", "false");
        syncBodyModalLock();
        setTimeout(() => closeModalBtn?.focus(), 30);
    }

    function closeGuideModal() {
        if (!guideModal || (!guideModal.classList.contains("open") && guideModal.style.display !== "flex")) return;
        guideModal.classList.remove("open");
        guideModal.style.display = "none";
        guideModal.setAttribute("aria-hidden", "true");
        syncBodyModalLock();
        if (previousGuideFocus && previousGuideFocus.isConnected) {
            previousGuideFocus.focus();
        }
        previousGuideFocus = null;
    }

    if (guideBtn) guideBtn.addEventListener("click", openGuideModal);
    if (closeModalBtn) closeModalBtn.addEventListener("click", closeGuideModal);
    if (modalBackdrop) modalBackdrop.addEventListener("click", closeGuideModal);
    window.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const isGuideOpen = Boolean(
            guideModal && (guideModal.classList.contains("open") || guideModal.style.display === "flex")
        );
        if (!isGuideOpen) return;
        // Strict Escape priority: Command Palette > Gesture Guide > CV Modal > Drawers > Bonsai Interactive
        if (document.querySelector("#commandPaletteModal.open")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        closeGuideModal();
    });

    function showFeedback(icon, text, persistMs = 2000) {
        if (!feedbackEl || !feedbackText) return;
        const iconEl = feedbackEl.querySelector(".gesture-icon");
        if (iconEl) iconEl.textContent = icon;
        feedbackText.textContent = text;
        feedbackEl.style.display = "flex";

        if (feedbackTimeout) {
            clearTimeout(feedbackTimeout);
            feedbackTimeout = null;
        }
        if (persistMs > 0) {
            feedbackTimeout = setTimeout(() => {
                feedbackTimeout = null;
                if (isTracking && feedbackText) {
                    if (iconEl) iconEl.textContent = "🖐️";
                    feedbackText.textContent = "Đang nhận diện bàn tay...";
                } else if (!isTracking && feedbackEl) {
                    feedbackEl.style.display = "none";
                }
            }, persistMs);
        }
    }

    function loadMediaPipeHands() {
        if (typeof window.Hands !== "undefined") return Promise.resolve();
        if (mediaPipeLoadPromise) return mediaPipeLoadPromise;

        mediaPipeLoadPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-lib="mediapipe-hands"]');
            if (existing) existing.remove();

            const script = document.createElement("script");
            script.setAttribute("data-lib", "mediapipe-hands");
            script.src = `${MEDIAPIPE_HANDS_BASE}/hands.js`;
            script.crossOrigin = "anonymous";
            script.onload = () => resolve();
            script.onerror = () => {
                mediaPipeLoadPromise = null;
                script.remove();
                reject(new Error("Không thể tải thư viện MediaPipe Hands. Vui lòng kiểm tra kết nối mạng."));
            };
            document.head.appendChild(script);
        });
        return mediaPipeLoadPromise;
    }

    function releaseMediaStream(stream) {
        if (!stream) return;
        stream.getTracks().forEach((track) => {
            try {
                track.stop();
            } catch (_) {}
        });
    }

    async function startCamera() {
        if (isTracking || isStarting) return;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showFeedback("⚠️", "Trình duyệt không hỗ trợ truy cập Camera cục bộ.", 4000);
            return;
        }

        const sessionId = ++startSessionId;
        isStarting = true;
        consecutiveInferErrors = 0;
        lastHandResultTime = 0;
        let acquiredStream = null;

        try {
            cameraBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> <span>Đang khởi động...</span>';
            cameraBtn.disabled = true;

            await loadMediaPipeHands();
            if (sessionId !== startSessionId) return;

            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "user",
                    width: { ideal: 320, max: 480 },
                    height: { ideal: 240, max: 360 },
                    frameRate: { ideal: 20, max: 24 }
                },
                audio: false
            });

            if (sessionId !== startSessionId) {
                releaseMediaStream(stream);
                return;
            }

            acquiredStream = stream;
            mediaStream = stream;
            if (pipVideo) {
                pipVideo.srcObject = stream;
                await pipVideo.play();
            }

            if (sessionId !== startSessionId) {
                releaseMediaStream(stream);
                if (mediaStream === stream) mediaStream = null;
                return;
            }

            isStarting = false;
            cameraBtn.style.display = "none";
            cameraBtn.disabled = false;
            cameraBtn.innerHTML = '<i class="fas fa-video" aria-hidden="true"></i> <span>Camera AI</span>';

            if (stopBtn) stopBtn.style.display = "inline-flex";
            if (pipWrapper) pipWrapper.style.display = "block";
            if (feedbackEl) feedbackEl.style.display = "flex";

            // Engage Bonsai free-explore orbit mode automatically so hand gestures control the tree cleanly
            if (world3D && typeof world3D.setBonsaiInteractive === "function") {
                engagedInteractiveByCamera = !world3D.isBonsaiInteractive?.();
                prevAutoRotateState = typeof world3D.isBonsaiAutoRotate === "function" ? world3D.isBonsaiAutoRotate() : true;
                world3D.setBonsaiInteractive(true, { autoRotate: false });
                syncRotateBtnUi(false);
            }

            showFeedback("🖐️", "Đã bật Camera AI! Giơ tay điều khiển • Nắm tay để giữ góc.", 3500);
            isTracking = true;
            setupDetector();
        } catch (err) {
            if (acquiredStream && acquiredStream !== mediaStream) {
                releaseMediaStream(acquiredStream);
            }
            if (sessionId !== startSessionId) return;
            isStarting = false;
            if (mediaStream) {
                releaseMediaStream(mediaStream);
                mediaStream = null;
            }
            if (pipVideo) {
                pipVideo.pause();
                pipVideo.srcObject = null;
            }
            console.warn("[HandAI] Camera access unavailable:", err?.message || err);
            cameraBtn.disabled = false;
            cameraBtn.style.display = "inline-flex";
            cameraBtn.innerHTML = '<i class="fas fa-video" aria-hidden="true"></i> <span>Camera AI</span>';
            showFeedback("⚠️", "Không thể mở Camera. Hãy cấp quyền Camera trong trình duyệt.", 4000);
        }
    }

    function stopCamera() {
        startSessionId += 1;
        const wasActive = isTracking || isStarting || Boolean(mediaStream) || engagedInteractiveByCamera;
        isStarting = false;
        isTracking = false;
        isProcessing = false;
        consecutiveInferErrors = 0;
        lastHandResultTime = 0;

        if (feedbackTimeout) {
            clearTimeout(feedbackTimeout);
            feedbackTimeout = null;
        }
        if (mediaStream) {
            releaseMediaStream(mediaStream);
            mediaStream = null;
        }
        if (pipVideo) {
            pipVideo.pause();
            pipVideo.srcObject = null;
        }
        if (pipCanvas) {
            const ctx = pipCanvas.getContext("2d");
            if (ctx) ctx.clearRect(0, 0, pipCanvas.width, pipCanvas.height);
        }
        if (animLoopId) {
            cancelAnimationFrame(animLoopId);
            animLoopId = null;
        }

        if (cameraBtn) {
            cameraBtn.disabled = false;
            cameraBtn.style.display = "inline-flex";
            cameraBtn.innerHTML = '<i class="fas fa-video" aria-hidden="true"></i> <span>Camera AI</span>';
        }
        if (stopBtn) stopBtn.style.display = "none";
        if (pipWrapper) pipWrapper.style.display = "none";
        if (feedbackEl) feedbackEl.style.display = "none";
        if (pipDot) pipDot.style.display = "none";

        if (!wasActive) return;

        if (prevAutoRotateState !== null && world3D && typeof world3D.setBonsaiAutoRotate === "function") {
            world3D.setBonsaiAutoRotate(prevAutoRotateState);
            syncRotateBtnUi(prevAutoRotateState);
            prevAutoRotateState = null;
        }
        if (engagedInteractiveByCamera && world3D && typeof world3D.setBonsaiInteractive === "function") {
            engagedInteractiveByCamera = false;
            world3D.setBonsaiInteractive(false);
        }
    }

    function setupDetector() {
        if (typeof window.Hands !== "undefined" && !handsDetector) {
            try {
                handsDetector = new window.Hands({
                    locateFile: (file) => `${MEDIAPIPE_HANDS_BASE}/${file}`
                });
                handsDetector.setOptions({
                    maxNumHands: 1,
                    modelComplexity: 0,
                    minDetectionConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });
                handsDetector.onResults(onHandResults);
            } catch (e) {
                console.warn("[HandAI] MediaPipe init warning:", e);
                handsDetector = null;
            }
        }
        if (!handsDetector) {
            stopCamera();
            showFeedback("⚠️", "Không thể khởi tạo mô hình nhận diện bàn tay.", 4500);
            return;
        }
        consecutiveInferErrors = 0;
        runFrameLoop();
    }

    function runFrameLoop() {
        if (animLoopId) cancelAnimationFrame(animLoopId);
        const loopSessionId = startSessionId;
        async function loop() {
            if (!isTracking || loopSessionId !== startSessionId) return;
            const now = performance.now();
            if (
                !isProcessing &&
                now - lastProcessTime >= INFER_INTERVAL &&
                pipVideo &&
                pipVideo.readyState >= 2 &&
                handsDetector &&
                procCtx &&
                !document.hidden
            ) {
                isProcessing = true;
                lastProcessTime = now;
                try {
                    procCtx.drawImage(pipVideo, 0, 0, procCanvas.width, procCanvas.height);
                    await handsDetector.send({ image: procCanvas });
                    if (loopSessionId === startSessionId) {
                        consecutiveInferErrors = 0;
                    }
                } catch (err) {
                    if (loopSessionId === startSessionId) {
                        consecutiveInferErrors += 1;
                        if (consecutiveInferErrors >= MAX_CONSECUTIVE_INFER_ERRORS) {
                            console.warn("[HandAI] Stopping camera after consecutive inference failures:", err?.message || err);
                            isProcessing = false;
                            stopCamera();
                            showFeedback("⚠️", "Camera AI gặp lỗi nhận diện liên tiếp và đã tự động tắt.", 4500);
                            return;
                        }
                    }
                } finally {
                    if (loopSessionId === startSessionId) {
                        isProcessing = false;
                    }
                }
            }
            if (isTracking && loopSessionId === startSessionId) {
                animLoopId = requestAnimationFrame(loop);
            }
        }
        animLoopId = requestAnimationFrame(loop);
    }

    function onHandResults(results) {
        if (!isTracking) return;

        const ctx = pipCanvas ? pipCanvas.getContext("2d") : null;
        const vw = (pipVideo && pipVideo.videoWidth) || 320;
        const vh = (pipVideo && pipVideo.videoHeight) || 240;

        if (pipCanvas && (pipCanvas.width !== vw || pipCanvas.height !== vh)) {
            pipCanvas.width = vw;
            pipCanvas.height = vh;
        }
        if (ctx) ctx.clearRect(0, 0, vw, vh);

        if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
            if (pipDot) pipDot.style.display = "none";
            lastHandResultTime = 0;
            return;
        }

        const landmarks = results.multiHandLandmarks[0];

        // Soft botanical sage / celadon skeleton overlay
        if (ctx) {
            ctx.save();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = "rgba(139, 196, 167, 0.85)";
            ctx.shadowColor = "rgba(99, 176, 136, 0.35)";
            ctx.shadowBlur = 3;

            HAND_CONNECTIONS.forEach(([i, j]) => {
                const p1 = landmarks[i];
                const p2 = landmarks[j];
                ctx.beginPath();
                ctx.moveTo(p1.x * vw, p1.y * vh);
                ctx.lineTo(p2.x * vw, p2.y * vh);
                ctx.stroke();
            });

            ctx.fillStyle = "rgba(238, 242, 239, 0.92)";
            ctx.shadowColor = "rgba(99, 176, 136, 0.35)";
            ctx.shadowBlur = 4;
            landmarks.forEach((p) => {
                ctx.beginPath();
                ctx.arc(p.x * vw, p.y * vh, 3.4, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.restore();
        }

        const rawPalmX = (landmarks[0].x + landmarks[9].x) * 0.5;
        const rawPalmY = (landmarks[0].y + landmarks[9].y) * 0.5;
        const userX = 1 - rawPalmX;
        const userY = rawPalmY;

        // Match the horizontally mirrored selfie preview (.tree-pip-video / .tree-pip-canvas have scaleX(-1))
        if (pipDot) {
            pipDot.style.display = "block";
            pipDot.style.left = `${(userX * 100).toFixed(2)}%`;
            pipDot.style.top = `${(userY * 100).toFixed(2)}%`;
        }

        const wrist = landmarks[0];
        function isFingerExtended(tipIdx, pipIdx) {
            const tip = landmarks[tipIdx];
            const pip = landmarks[pipIdx];
            const dTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
            const dPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
            return dTip > dPip * 1.15;
        }

        const pinkyMcp = landmarks[17];
        const thumbTip = landmarks[4];
        const thumbIp = landmarks[3];
        const dThumbTip = Math.hypot(thumbTip.x - pinkyMcp.x, thumbTip.y - pinkyMcp.y);
        const dThumbIp = Math.hypot(thumbIp.x - pinkyMcp.x, thumbIp.y - pinkyMcp.y);
        const thumbExtended = dThumbTip > dThumbIp * 1.12;

        const extendedCount = [
            thumbExtended,
            isFingerExtended(8, 6),
            isFingerExtended(12, 10),
            isFingerExtended(16, 14),
            isFingerExtended(20, 18)
        ].filter(Boolean).length;

        const now = performance.now();

        // Invariant: Closed fist (0 extended fingers) MUST hold the current view and return immediately!
        if (extendedCount === 0) {
            lastHandResultTime = now;
            showFeedback("✊", "Đang giữ nguyên góc nhìn (Nắm tay)", 1400);
            return;
        }

        if (now - lastSeasonSwitchTime > 1200) {
            if (extendedCount === 1) {
                world3D?.applySeason("spring", true);
                showFeedback("🌸", "Mùa Xuân (1 ngón tay)", 2000);
                lastSeasonSwitchTime = now;
            } else if (extendedCount === 2) {
                world3D?.applySeason("summer", true);
                showFeedback("☀️", "Mùa Hạ (2 ngón tay)", 2000);
                lastSeasonSwitchTime = now;
            } else if (extendedCount === 3) {
                world3D?.applySeason("autumn", true);
                showFeedback("🍁", "Mùa Thu (3 ngón tay)", 2000);
                lastSeasonSwitchTime = now;
            } else if (extendedCount >= 4) {
                world3D?.applySeason("winter", true);
                showFeedback("❄️", "Mùa Đông (Xòe bàn tay)", 2000);
                lastSeasonSwitchTime = now;
            }
        }

        const rawDtSec = lastHandResultTime > 0 ? (now - lastHandResultTime) / 1000 : INFER_INTERVAL / 1000;
        lastHandResultTime = now;
        // Clamp inference dt to [16ms, 150ms] and normalize to nominal 66ms cadence for device parity
        const dtSec = Math.max(0.016, Math.min(0.15, rawDtSec));
        const dtScale = dtSec / (INFER_INTERVAL / 1000);

        const dx = userX - 0.5;
        const dy = userY - 0.5;
        const deadband = 0.07;
        const handSpan = Math.hypot(landmarks[9].x - landmarks[0].x, landmarks[9].y - landmarks[0].y);

        let dTheta = 0;
        let dPhi = 0;
        let dRadius = 0;

        if (Math.abs(dx) > deadband) {
            dTheta = (dx > 0 ? dx - deadband : dx + deadband) * 0.095 * dtScale;
        }
        if (Math.abs(dy) > deadband) {
            dPhi = (dy > 0 ? dy - deadband : dy + deadband) * 0.05 * dtScale;
        }
        if (handSpan > 0.28) {
            dRadius = -0.35 * dtScale;
            showFeedback("🔍", "Phóng to (Tay lại gần)", 900);
        } else if (handSpan < 0.13 && handSpan > 0.04) {
            dRadius = 0.35 * dtScale;
            showFeedback("🔍", "Thu nhỏ (Tay ra xa)", 900);
        }

        world3D?.applyHandOrbitDelta(dTheta, dPhi, dRadius);
    }

    function handlePageTeardown() {
        stopCamera();
        if (handsDetector) {
            const detector = handsDetector;
            handsDetector = null;
            if (typeof detector.close === "function") {
                try {
                    const maybePromise = detector.close();
                    if (maybePromise && typeof maybePromise.catch === "function") {
                        maybePromise.catch(() => {});
                    }
                } catch (_) {}
            }
        }
    }

    cameraBtn.addEventListener("click", startCamera);
    if (stopBtn) stopBtn.addEventListener("click", stopCamera);
    window.addEventListener("pagehide", handlePageTeardown);
    window.addEventListener("beforeunload", handlePageTeardown);

    return {
        startCamera,
        stopCamera,
        isActive: () => isTracking || isStarting
    };
}
