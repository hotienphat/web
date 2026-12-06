import { audioPlaylist, phepMauLyrics } from "../data.js";

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatTime(t) {
    if (!Number.isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function createAudioEngine() {
    const audioPlayer = new Audio();
    audioPlayer.crossOrigin = "anonymous";
    audioPlayer.preload = "metadata";

    let currentTrackIndex = 0;
    let currentLyricIndex = -1;
    let lyricRenderToken = 0;
    let isLyricsEnabled = true;
    let isSeeking = false;
    let lastNonZeroVolume = 1;

    // Web Audio API FFT nodes (lazy initialized ONLY on genuine user gesture)
    let audioCtx = null;
    let analyser = null;
    let sourceNode = null;
    let freqData = null;
    let fallbackElapsed = 0;
    let cachedSpectrumGrad = null;
    let cachedSpectrumGradTheme = null;
    let cachedSpectrumGradHeight = 0;
    const fftBands = new Float32Array(32);
    const fftState = {
        bass: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        bands: fftBands,
        isPlaying: false
    };

    // DOM elements
    const playPauseMusicBtn = document.getElementById("playPauseMusicBtn");
    const stopMusicBtn = document.getElementById("stopMusicBtn");
    const musicProgressBar = document.getElementById("musicProgressBar");
    const albumArtElement = document.getElementById("albumArt");
    const currentTimeEl = document.getElementById("currentTime");
    const durationEl = document.getElementById("durationTime");
    const songTitleEl = document.getElementById("songTitle");
    const songArtistEl = document.getElementById("songArtist");
    const volumeBtn = document.getElementById("volumeBtn");
    const volumeSlider = document.getElementById("volumeSlider");
    const prevTrackBtn = document.getElementById("prevTrackBtn");
    const nextTrackBtn = document.getElementById("nextTrackBtn");
    const topNavDock = document.getElementById("topNavDock");
    const currentLyricEl = document.getElementById("navCurrentLyric");
    const nextLyricEl = document.getElementById("navNextLyric");
    const navLyricsTrackName = document.getElementById("navLyricsTrackName");
    const navLyricsCloseBtn = document.getElementById("navLyricsCloseBtn");
    const playerDockBtn = document.getElementById("playerDockBtn");
    const playerDrawerBackdrop = document.getElementById("playerDrawerBackdrop");
    const playerPanel = document.getElementById("playerPanel");
    const closePlayerBtn = document.getElementById("closePlayerBtn");
    const toggleLyricsBtn = document.getElementById("toggleLyricsBtn");
    const nowPlayingIndicator = document.getElementById("nowPlayingIndicator");
    const spectrumCanvas = document.getElementById("drawerSpectrumCanvas");
    const spectrumCtx = spectrumCanvas ? spectrumCanvas.getContext("2d") : null;
    const dockWaveBars = Array.from(document.querySelectorAll(".dock-equalizer span"));
    const islandWaveBars = Array.from(document.querySelectorAll(".lyrics-pill-wave span"));

    // Prevent Lenis from hijacking wheel scroll inside the Music Drawer
    if (playerPanel) {
        playerPanel.setAttribute("data-lenis-prevent", "");
        playerPanel.setAttribute("aria-hidden", "true");
    }

    function ensureWebAudio(fromUserGesture = false) {
        if (audioCtx) {
            if (audioCtx.state === "suspended") {
                audioCtx.resume().catch(() => {});
            }
            return;
        }
        // Never bind MediaElementSource outside a user gesture (avoids silent output if context starts suspended)
        if (!fromUserGesture) return;

        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        try {
            audioCtx = new Ctx();
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.82;
            sourceNode = audioCtx.createMediaElementSource(audioPlayer);
            sourceNode.connect(analyser);
            analyser.connect(audioCtx.destination);
            freqData = new Uint8Array(analyser.frequencyBinCount);
            if (audioCtx.state === "suspended") {
                audioCtx.resume().catch(() => {});
            }
        } catch (err) {
            console.warn("[AudioFFT] Fallback to synthetic envelope:", err?.message || err);
            audioCtx = null;
            analyser = null;
            sourceNode = null;
            freqData = null;
        }
    }

    function isGestureModalOpen() {
        const el = document.getElementById("treeGestureModal");
        return Boolean(el && (el.classList.contains("open") || el.style.display === "flex"));
    }

    function openDrawer() {
        window.dispatchEvent(new CustomEvent("fot:draweropen", { detail: { id: "playerPanel" } }));
        if (playerPanel) {
            playerPanel.classList.add("open");
            playerPanel.setAttribute("aria-hidden", "false");
        }
        if (playerDrawerBackdrop) playerDrawerBackdrop.classList.add("open");
        window.dispatchEvent(new CustomEvent("fot:overlaychange"));
    }

    function closeDrawer() {
        if (playerPanel) {
            playerPanel.classList.remove("open");
            playerPanel.setAttribute("aria-hidden", "true");
        }
        if (playerDrawerBackdrop) playerDrawerBackdrop.classList.remove("open");
        window.dispatchEvent(new CustomEvent("fot:overlaychange"));
    }

    window.addEventListener("fot:draweropen", (e) => {
        if (e.detail?.id !== "playerPanel" && playerPanel && playerPanel.classList.contains("open")) {
            closeDrawer();
        }
    });

    function toggleDrawer() {
        if (!playerPanel) return;
        const willOpen = !playerPanel.classList.contains("open");
        if (willOpen) openDrawer();
        else closeDrawer();
    }

    function resetWaveBars() {
        for (let i = 0; i < dockWaveBars.length; i++) {
            if (dockWaveBars[i].style.height) dockWaveBars[i].style.height = "";
            if (dockWaveBars[i].style.animation) dockWaveBars[i].style.animation = "";
        }
        for (let i = 0; i < islandWaveBars.length; i++) {
            if (islandWaveBars[i].style.height) islandWaveBars[i].style.height = "";
            if (islandWaveBars[i].style.animation) islandWaveBars[i].style.animation = "";
        }
    }

    function renderPlaylist() {
        const playlistList = document.getElementById("playlistList");
        if (!playlistList || !audioPlaylist.length) return;

        playlistList.innerHTML = audioPlaylist
            .map((song, idx) => {
                const isActive = idx === currentTrackIndex;
                const trackNum = (idx + 1).toString().padStart(2, "0");
                const safeTitle = escapeHtml(song.title);
                const safeArtist = escapeHtml(song.artist);
                const safeArt = escapeHtml(song.albumArt || "./assets/avt.jpg");
                return `
                    <button type="button" class="playlist-item ${isActive ? "active" : ""}" data-index="${idx}">
                        <span class="playlist-item-idx">${trackNum}</span>
                        <img src="${safeArt}" alt="${safeTitle}" class="playlist-item-thumb" loading="lazy">
                        <div class="playlist-item-info">
                            <div class="playlist-item-title">${safeTitle}</div>
                            <div class="playlist-item-artist">${safeArtist}</div>
                        </div>
                        <div class="playlist-item-wave ${isActive && !audioPlayer.paused ? "playing" : ""}">
                            <span></span><span></span><span></span>
                        </div>
                    </button>
                `;
            })
            .join("");

        playlistList.querySelectorAll(".playlist-item").forEach((item) => {
            item.addEventListener("click", () => {
                const idx = parseInt(item.getAttribute("data-index"), 10);
                if (isNaN(idx)) return;
                if (idx === currentTrackIndex && !audioPlayer.paused) {
                    togglePlayPause();
                } else {
                    playTrackByIndex(idx);
                }
            });
        });
    }

    function updatePlaylistUI() {
        const playlistList = document.getElementById("playlistList");
        const isPlaying = !audioPlayer.paused && !audioPlayer.ended;
        if (playlistList) {
            playlistList.querySelectorAll(".playlist-item").forEach((item, idx) => {
                const isActive = idx === currentTrackIndex;
                item.classList.toggle("active", isActive);
                item.setAttribute("aria-current", isActive ? "true" : "false");
                const wave = item.querySelector(".playlist-item-wave");
                if (wave) wave.classList.toggle("playing", isActive && isPlaying);
            });
        }
        if (playerDockBtn) {
            playerDockBtn.classList.toggle("playing", isPlaying);
        }
    }

    function updateLyricsIcon() {
        if (!toggleLyricsBtn) return;
        toggleLyricsBtn.style.opacity = isLyricsEnabled ? "1" : "0.5";
        toggleLyricsBtn.style.color = isLyricsEnabled ? "var(--accent-cyan)" : "inherit";
        toggleLyricsBtn.classList.toggle("active", isLyricsEnabled);
        toggleLyricsBtn.setAttribute("aria-pressed", String(isLyricsEnabled));
    }

    function updatePlayPauseIcon() {
        if (!playPauseMusicBtn) return;
        const paused = audioPlayer.paused || audioPlayer.ended;
        playPauseMusicBtn.innerHTML = paused
            ? '<i class="fas fa-play fa-lg" aria-hidden="true"></i>'
            : '<i class="fas fa-pause fa-lg" aria-hidden="true"></i>';
        playPauseMusicBtn.setAttribute("aria-label", paused ? "Phát nhạc" : "Tạm dừng nhạc");
    }

    function updateVolumeIcon() {
        if (!volumeBtn) return;
        const isMuted = audioPlayer.muted || audioPlayer.volume === 0;
        const iconClass = isMuted
            ? "fa-volume-xmark"
            : audioPlayer.volume < 0.5
                ? "fa-volume-low"
                : "fa-volume-high";
        volumeBtn.innerHTML = `<i class="fas ${iconClass}" aria-hidden="true"></i>`;
        volumeBtn.setAttribute("aria-label", isMuted ? "Mở tiếng" : "Tắt tiếng");
    }

    function updateTrackButtonsState() {
        if (!prevTrackBtn || !nextTrackBtn) return;
        const disable = audioPlaylist.length <= 1;
        prevTrackBtn.disabled = disable;
        nextTrackBtn.disabled = disable;
        [prevTrackBtn, nextTrackBtn].forEach((btn) => {
            btn.style.opacity = disable ? "0.4" : "1";
            btn.style.pointerEvents = disable ? "none" : "auto";
        });
    }

    function clearLyricsDisplay() {
        lyricRenderToken += 1;
        currentLyricIndex = -1;
        if (topNavDock) topNavDock.classList.remove("has-lyrics");
        if (currentLyricEl) {
            currentLyricEl.textContent = "";
            currentLyricEl.classList.remove("active");
        }
        if (nextLyricEl) nextLyricEl.textContent = "";
    }

    function syncDurationUI() {
        const dur = audioPlayer.duration;
        if (Number.isFinite(dur) && dur > 0) {
            if (musicProgressBar) {
                musicProgressBar.min = "0";
                musicProgressBar.max = String(dur);
                if (!isSeeking) {
                    musicProgressBar.value = String(Math.min(audioPlayer.currentTime, dur));
                }
            }
            if (durationEl) durationEl.textContent = formatTime(dur);
        }
    }

    function loadTrack(idx) {
        if (idx < 0 || idx >= audioPlaylist.length) return;
        currentTrackIndex = idx;
        isSeeking = false;
        const track = audioPlaylist[idx];
        const vol = audioPlayer.volume;
        const muted = audioPlayer.muted;

        audioPlayer.src = track.src;
        audioPlayer.preload = "metadata";
        audioPlayer.volume = vol;
        audioPlayer.muted = muted;

        if (albumArtElement) {
            albumArtElement.src = track.albumArt;
            albumArtElement.alt = track.title;
            albumArtElement.classList.remove("spinning", "paused");
        }
        if (songTitleEl) songTitleEl.textContent = track.title;
        if (songArtistEl) songArtistEl.textContent = track.artist;
        if (musicProgressBar) {
            musicProgressBar.min = "0";
            musicProgressBar.max = "100";
            musicProgressBar.value = "0";
        }
        if (currentTimeEl) currentTimeEl.textContent = formatTime(0);
        if (durationEl) durationEl.textContent = formatTime(0);
        if (nowPlayingIndicator) nowPlayingIndicator.classList.remove("active");

        clearLyricsDisplay();
        updatePlayPauseIcon();
        updateTrackButtonsState();
        updateVolumeIcon();
        updatePlaylistUI();

        if (track.dominantColor) {
            document.documentElement.style.setProperty("--dynamic-glow-1", track.dominantColor);
        }
        window.dispatchEvent(new CustomEvent("fot:trackchange", { detail: { index: idx, track } }));
    }

    function safePlayAudio(fromUserGesture = true) {
        ensureWebAudio(Boolean(fromUserGesture));
        const p = audioPlayer.play();
        if (p && typeof p.catch === "function") {
            return p.catch((err) => {
                if (err && err.name === "AbortError") return;
                console.warn("[Audio] Play blocked:", err?.message || err);
            });
        }
        return Promise.resolve();
    }

    function playTrackByIndex(idx) {
        removeUnlockListeners();
        loadTrack(idx);
        return safePlayAudio(true);
    }

    function togglePlayPause() {
        removeUnlockListeners();
        ensureWebAudio(true);
        if (audioPlayer.paused || audioPlayer.ended) {
            safePlayAudio(true);
        } else {
            audioPlayer.pause();
        }
    }

    function stopAudio() {
        removeUnlockListeners();
        isSeeking = false;
        audioPlayer.pause();
        try {
            audioPlayer.currentTime = 0;
        } catch (_) {}
        if (musicProgressBar) musicProgressBar.value = "0";
        if (currentTimeEl) currentTimeEl.textContent = formatTime(0);
        if (albumArtElement) {
            albumArtElement.classList.remove("spinning", "paused");
        }
        if (nowPlayingIndicator) nowPlayingIndicator.classList.remove("active");
        clearLyricsDisplay();
        fftState.bass = 0;
        fftState.mid = 0;
        fftState.treble = 0;
        fftState.energy = 0;
        fftState.isPlaying = false;
        fftBands.fill(0);
        resetWaveBars();
        if (spectrumCtx && spectrumCanvas) {
            spectrumCtx.clearRect(0, 0, spectrumCanvas.width, spectrumCanvas.height);
        }
        updatePlayPauseIcon();
        updatePlaylistUI();
    }

    function playNextTrack(fromUserGesture = true) {
        const isGesture = Boolean(fromUserGesture);
        if (isGesture) removeUnlockListeners();
        const nextIdx = (currentTrackIndex + 1) % audioPlaylist.length;
        loadTrack(nextIdx);
        return safePlayAudio(isGesture);
    }

    function playPrevTrack() {
        removeUnlockListeners();
        const prevIdx = (currentTrackIndex - 1 + audioPlaylist.length) % audioPlaylist.length;
        loadTrack(prevIdx);
        return safePlayAudio(true);
    }

    function setVolume() {
        if (!volumeSlider) return;
        const v = Math.max(0, Math.min(1, parseFloat(volumeSlider.value)));
        const safeVol = Number.isFinite(v) ? v : 1;
        audioPlayer.volume = safeVol;
        audioPlayer.muted = safeVol === 0;
        if (safeVol > 0) lastNonZeroVolume = safeVol;
        updateVolumeIcon();
    }

    function toggleMute() {
        const willMute = !(audioPlayer.muted || audioPlayer.volume === 0);
        if (willMute) {
            if (audioPlayer.volume > 0) lastNonZeroVolume = audioPlayer.volume;
            audioPlayer.muted = true;
            if (volumeSlider) volumeSlider.value = "0";
        } else {
            audioPlayer.muted = false;
            const restored = lastNonZeroVolume > 0 ? lastNonZeroVolume : 0.6;
            audioPlayer.volume = restored;
            if (volumeSlider) volumeSlider.value = String(restored);
        }
        updateVolumeIcon();
    }

    function updateLyrics(time) {
        if (!isLyricsEnabled) {
            clearLyricsDisplay();
            return;
        }
        const track = audioPlaylist[currentTrackIndex];
        const lyricsList =
            track && track.lyrics
                ? track.lyrics
                : track && track.title && track.title.includes("Phép Màu")
                    ? phepMauLyrics
                    : null;

        if (!lyricsList || audioPlayer.paused || audioPlayer.ended) {
            clearLyricsDisplay();
            return;
        }

        if (topNavDock) topNavDock.classList.add("has-lyrics");
        if (navLyricsTrackName) navLyricsTrackName.textContent = track.title.split("(")[0].trim();

        let newIdx = -1;
        for (let i = 0; i < lyricsList.length; i++) {
            if (time >= lyricsList[i].time) newIdx = i;
            else break;
        }

        if (newIdx !== currentLyricIndex) {
            currentLyricIndex = newIdx;
            const token = ++lyricRenderToken;

            if (currentLyricIndex !== -1 && lyricsList[currentLyricIndex]) {
                if (currentLyricEl) {
                    currentLyricEl.classList.remove("active");
                    const text = lyricsList[currentLyricIndex].text;
                    requestAnimationFrame(() => {
                        if (token !== lyricRenderToken || !isLyricsEnabled || audioPlayer.paused || audioPlayer.ended) {
                            return;
                        }
                        if (currentLyricEl) {
                            currentLyricEl.textContent = text;
                            currentLyricEl.classList.add("active");
                        }
                    });
                }
            } else if (currentLyricEl) {
                currentLyricEl.textContent = "";
                currentLyricEl.classList.remove("active");
            }

            const nextIdx = currentLyricIndex + 1;
            if (nextLyricEl) {
                nextLyricEl.textContent =
                    nextIdx < lyricsList.length && lyricsList[nextIdx] && lyricsList[nextIdx].text.trim()
                        ? lyricsList[nextIdx].text
                        : "";
            }
        }
    }

    // Only attach unlock to true user-activation gestures (never wheel/scroll)
    // and guard against concurrent pointerdown + click double firing.
    let unlockBound = false;
    let isUnlocking = false;
    const activationEvents = ["pointerdown", "click", "touchstart", "keydown"];
    const ignoredUnlockKeys = new Set([
        "Escape", "Tab", "Control", "Meta", "Alt", "Shift",
        "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
        "PageUp", "PageDown", "Home", "End"
    ]);

    function removeUnlockListeners() {
        if (!unlockBound) return;
        unlockBound = false;
        isUnlocking = false;
        activationEvents.forEach((evt) => {
            window.removeEventListener(evt, handleFirstActivation, { capture: true });
        });
    }

    function handleFirstActivation(e) {
        if (isUnlocking) return;

        if (e.type === "keydown") {
            if (e.ctrlKey || e.metaKey || e.altKey || ignoredUnlockKeys.has(e.key)) return;
            const activeTag = document.activeElement?.tagName;
            if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT" || document.activeElement?.isContentEditable) {
                return;
            }
        }

        const target = e?.target;
        if (target && typeof target.closest === "function") {
            // Let player controls handle Play/Pause directly without double-toggling
            if (target.closest("#playerPanel, #playerDockBtn, #navLyricsCloseBtn")) {
                ensureWebAudio(true);
                removeUnlockListeners();
                return;
            }
            // Don't hijack modal, drawer, or form interactions with surprise autoplay
            if (target.closest("#commandPaletteModal, #cvViewerModal, #labArchiveDrawer, #treeGestureModal, input, textarea, select")) {
                return;
            }
        }

        ensureWebAudio(true);
        if (!audioPlayer.paused) {
            removeUnlockListeners();
            return;
        }

        isUnlocking = true;
        const p = audioPlayer.play();
        if (p && typeof p.then === "function") {
            p.then(() => {
                updatePlayPauseIcon();
                removeUnlockListeners();
            }).catch(() => {
                isUnlocking = false;
            });
        } else {
            isUnlocking = false;
        }
    }

    function bindUnlockListeners() {
        if (unlockBound) return;
        unlockBound = true;
        activationEvents.forEach((evt) => {
            window.addEventListener(evt, handleFirstActivation, {
                passive: true,
                capture: true
            });
        });
    }

    function startBackgroundMusic(fromUserGesture = true) {
        if (currentTrackIndex !== 0) loadTrack(0);
        ensureWebAudio(Boolean(fromUserGesture));

        if (!audioPlayer.paused && !audioPlayer.ended) {
            if (!audioCtx || audioCtx.state !== "running") {
                bindUnlockListeners();
            }
            return;
        }

        const playPromise = audioPlayer.play();
        if (playPromise && typeof playPromise.then === "function") {
            playPromise
                .then(() => {
                    updatePlayPauseIcon();
                    if (!audioCtx || audioCtx.state !== "running") {
                        bindUnlockListeners();
                    } else {
                        removeUnlockListeners();
                    }
                })
                .catch(() => {
                    bindUnlockListeners();
                });
        }
    }

    function getSpectrumGradient(isLight, h) {
        if (cachedSpectrumGrad && cachedSpectrumGradTheme === isLight && cachedSpectrumGradHeight === h) {
            return cachedSpectrumGrad;
        }
        const grad = spectrumCtx.createLinearGradient(0, 0, 0, h);
        if (isLight) {
            grad.addColorStop(0, "#2f7a58");
            grad.addColorStop(1, "rgba(74, 147, 114, 0.25)");
        } else {
            grad.addColorStop(0, "#8bc4a7");
            grad.addColorStop(0.55, "#63b088");
            grad.addColorStop(1, "rgba(99, 176, 136, 0.18)");
        }
        cachedSpectrumGrad = grad;
        cachedSpectrumGradTheme = isLight;
        cachedSpectrumGradHeight = h;
        return grad;
    }

    // Tick called from master gsap.ticker: computes real FFT bands & draws drawer spectrum
    function updateFFT(dt = 1 / 60) {
        if (document.hidden) return fftState;

        const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 1 / 60;
        const frames60 = safeDt * 60;
        const smooth = (alpha) => 1 - Math.pow(1 - alpha, frames60);
        fallbackElapsed += safeDt;

        const playing = !audioPlayer.paused && !audioPlayer.ended;
        fftState.isPlaying = playing;

        let usedLiveAnalyser = false;
        if (playing && audioCtx && audioCtx.state === "running" && analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            let totalSum = 0;
            for (let i = 0; i < freqData.length; i++) totalSum += freqData[i];

            if (totalSum > 4 || audioPlayer.muted || audioPlayer.volume === 0) {
                usedLiveAnalyser = true;
                let bassSum = 0;
                let midSum = 0;
                let trebleSum = 0;
                const binCount = freqData.length; // 128

                for (let i = 0; i < 12; i++) bassSum += freqData[i];
                for (let i = 12; i < 48; i++) midSum += freqData[i];
                for (let i = 48; i < Math.min(110, binCount); i++) trebleSum += freqData[i];

                const targetBass = bassSum / (12 * 255);
                const targetMid = midSum / (36 * 255);
                const targetTreble = trebleSum / (62 * 255);

                const mainLerp = smooth(0.25);
                const bandLerp = smooth(0.32);
                fftState.bass += (targetBass - fftState.bass) * mainLerp;
                fftState.mid += (targetMid - fftState.mid) * mainLerp;
                fftState.treble += (targetTreble - fftState.treble) * mainLerp;
                fftState.energy = fftState.bass * 0.5 + fftState.mid * 0.35 + fftState.treble * 0.15;

                for (let b = 0; b < 32; b++) {
                    const startBin = Math.floor((b / 32) * 96);
                    const val = freqData[startBin] / 255;
                    fftBands[b] += (val - fftBands[b]) * bandLerp;
                }
            }
        }

        if (playing && !usedLiveAnalyser) {
            // Smooth procedural fallback when Web Audio API is unavailable, suspended, or silent
            const fbMainLerp = smooth(0.18);
            const fbBandLerp = smooth(0.24);
            const pulse = 0.25 + Math.abs(Math.sin(fallbackElapsed * 3.8)) * 0.32;
            fftState.bass += (pulse - fftState.bass) * fbMainLerp;
            fftState.mid += (pulse * 0.72 - fftState.mid) * fbMainLerp;
            fftState.treble += (pulse * 0.45 - fftState.treble) * fbMainLerp;
            fftState.energy = fftState.bass * 0.6;
            for (let b = 0; b < 32; b++) {
                const target = Math.max(0.08, Math.sin(fallbackElapsed * 4 + b * 0.45) * 0.35 + 0.4);
                fftBands[b] += (target - fftBands[b]) * fbBandLerp;
            }
        } else if (!playing) {
            const mainDecay = 1 - smooth(1 - 0.88);
            const bandDecay = 1 - smooth(1 - 0.86);
            fftState.bass = fftState.bass < 0.004 ? 0 : fftState.bass * mainDecay;
            fftState.mid = fftState.mid < 0.004 ? 0 : fftState.mid * mainDecay;
            fftState.treble = fftState.treble < 0.004 ? 0 : fftState.treble * mainDecay;
            fftState.energy = fftState.energy < 0.004 ? 0 : fftState.energy * mainDecay;
            for (let b = 0; b < 32; b++) {
                fftBands[b] = fftBands[b] < 0.004 ? 0 : fftBands[b] * bandDecay;
            }
        }

        // Drive equalizer pills live when playing; reset cleanly when paused/stopped
        if (playing) {
            const dockBarSpan = window.innerWidth <= 900 ? 9.5 : 14;
            for (let i = 0; i < dockWaveBars.length; i++) {
                const h = 4 + fftBands[i * 5 + 1] * dockBarSpan;
                dockWaveBars[i].style.animation = "none";
                dockWaveBars[i].style.height = `${h.toFixed(1)}px`;
            }
            for (let i = 0; i < islandWaveBars.length; i++) {
                const h = 4 + fftBands[i * 6 + 2] * 11.5;
                islandWaveBars[i].style.animation = "none";
                islandWaveBars[i].style.height = `${h.toFixed(1)}px`;
            }
        } else {
            resetWaveBars();
        }

        // Draw spectrum canvas inside Music Drawer when open
        if (spectrumCtx && spectrumCanvas && playerPanel && playerPanel.classList.contains("open")) {
            const w = spectrumCanvas.width;
            const h = spectrumCanvas.height;
            spectrumCtx.clearRect(0, 0, w, h);
            const isLight = document.documentElement.classList.contains("light-theme");
            const barW = w / 32;
            const barDrawW = Math.max(2, barW - 2.5);
            spectrumCtx.fillStyle = getSpectrumGradient(isLight, h);
            for (let i = 0; i < 32; i++) {
                const amp = Math.max(playing ? 0.08 : 0.04, fftBands[i]);
                const barH = amp * (h - 6);
                const x = i * barW + 1;
                const y = h - barH;
                spectrumCtx.fillRect(x, y, barDrawW, barH);
            }
        }

        return fftState;
    }

    // Seeking logic: never fight timeupdate while dragging slider
    function commitSeekFromSlider() {
        if (!musicProgressBar) return;
        const dur = audioPlayer.duration;
        const rawVal = parseFloat(musicProgressBar.value);
        if (!Number.isFinite(rawVal)) return;
        const targetTime = Number.isFinite(dur) && dur > 0 ? Math.max(0, Math.min(dur, rawVal)) : Math.max(0, rawVal);
        if (Number.isFinite(dur) && dur > 0) {
            try {
                audioPlayer.currentTime = targetTime;
            } catch (_) {}
        }
        if (currentTimeEl) currentTimeEl.textContent = formatTime(targetTime);
        updateLyrics(targetTime);
    }

    // Bind UI controls
    if (playerDockBtn) playerDockBtn.addEventListener("click", toggleDrawer);
    if (closePlayerBtn) closePlayerBtn.addEventListener("click", closeDrawer);
    if (playerDrawerBackdrop) playerDrawerBackdrop.addEventListener("click", closeDrawer);
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && playerPanel && playerPanel.classList.contains("open")) {
            // Defer to higher-priority overlays: Command Palette > Gesture Guide > CV Modal
            if (
                document.querySelector("#commandPaletteModal.open, #cvViewerModal.open") ||
                isGestureModalOpen()
            ) {
                return;
            }
            e.preventDefault();
            e.stopImmediatePropagation();
            closeDrawer();
        }
    });

    if (playPauseMusicBtn) playPauseMusicBtn.addEventListener("click", togglePlayPause);
    if (stopMusicBtn) stopMusicBtn.addEventListener("click", stopAudio);
    if (musicProgressBar) {
        const startSeek = () => {
            isSeeking = true;
        };
        const endSeek = () => {
            if (!isSeeking) return;
            commitSeekFromSlider();
            isSeeking = false;
        };

        musicProgressBar.addEventListener("pointerdown", startSeek);
        musicProgressBar.addEventListener("touchstart", startSeek, { passive: true });
        musicProgressBar.addEventListener("input", () => {
            const val = parseFloat(musicProgressBar.value) || 0;
            if (currentTimeEl) currentTimeEl.textContent = formatTime(val);
            if (!isSeeking) {
                // Keyboard arrow seek or direct assistive input
                commitSeekFromSlider();
            }
        });
        musicProgressBar.addEventListener("change", () => {
            commitSeekFromSlider();
            isSeeking = false;
        });
        window.addEventListener("pointerup", endSeek);
        window.addEventListener("pointercancel", endSeek);
        window.addEventListener("touchend", endSeek, { passive: true });
        window.addEventListener("touchcancel", endSeek, { passive: true });
    }
    if (volumeSlider) volumeSlider.addEventListener("input", setVolume);
    if (volumeBtn) volumeBtn.addEventListener("click", toggleMute);
    if (prevTrackBtn) prevTrackBtn.addEventListener("click", () => playPrevTrack());
    if (nextTrackBtn) nextTrackBtn.addEventListener("click", () => playNextTrack(true));

    if (toggleLyricsBtn) {
        toggleLyricsBtn.addEventListener("click", () => {
            isLyricsEnabled = !isLyricsEnabled;
            updateLyricsIcon();
            if (!isLyricsEnabled) {
                clearLyricsDisplay();
            } else {
                currentLyricIndex = -1;
                updateLyrics(audioPlayer.currentTime);
            }
        });
    }
    if (navLyricsCloseBtn) {
        navLyricsCloseBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            isLyricsEnabled = false;
            updateLyricsIcon();
            clearLyricsDisplay();
        });
    }

    audioPlayer.addEventListener("timeupdate", () => {
        if (!isSeeking && musicProgressBar && currentTimeEl && Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0) {
            musicProgressBar.value = String(audioPlayer.currentTime);
            currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
        }
        if (!isSeeking) {
            updateLyrics(audioPlayer.currentTime);
        }
    });
    audioPlayer.addEventListener("loadedmetadata", syncDurationUI);
    audioPlayer.addEventListener("durationchange", syncDurationUI);
    audioPlayer.addEventListener("ended", () => playNextTrack(false));
    audioPlayer.addEventListener("play", () => {
        if (audioCtx && audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        updatePlayPauseIcon();
        if (albumArtElement) {
            albumArtElement.classList.add("spinning");
            albumArtElement.classList.remove("paused");
        }
        if (nowPlayingIndicator) nowPlayingIndicator.classList.add("active");
        updatePlaylistUI();
        currentLyricIndex = -1;
        updateLyrics(audioPlayer.currentTime);
    });
    audioPlayer.addEventListener("pause", () => {
        updatePlayPauseIcon();
        if (albumArtElement) albumArtElement.classList.add("paused");
        if (nowPlayingIndicator) nowPlayingIndicator.classList.remove("active");
        clearLyricsDisplay();
        resetWaveBars();
        updatePlaylistUI();
    });
    audioPlayer.addEventListener("error", () => {
        if (albumArtElement) albumArtElement.classList.remove("spinning", "paused");
        if (nowPlayingIndicator) nowPlayingIndicator.classList.remove("active");
        clearLyricsDisplay();
        resetWaveBars();
        updatePlayPauseIcon();
        updatePlaylistUI();
    });

    renderPlaylist();
    loadTrack(0);
    setVolume();
    updateLyricsIcon();

    return {
        audioPlayer,
        getAudioFFT: () => fftState,
        updateFFT,
        startBackgroundMusic,
        togglePlayPause,
        playTrackByIndex,
        openDrawer,
        closeDrawer,
        toggleDrawer,
        getPlaylist: () => audioPlaylist
    };
}
