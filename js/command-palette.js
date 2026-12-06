import {
    actsConfig,
    audioPlaylist,
    labArchiveProjects,
    profileKnowledge,
    projectsData,
    shortcutSections
} from "../data.js";

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeText(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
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

function localConciergeAnswer(question) {
    const q = normalizeText(question);
    const sections = [];

    if (/(giam thi|ne nep|p2p|mqtt|webrtc|indexeddb)/.test(q)) {
        const p = projectsData[0];
        sections.push(`**${p.title}** (${p.demoUrl})\n${p.description}\n\nĐiểm nổi bật:\n• ${p.highlights.join("\n• ")}`);
    }
    if (/(ky luat|excel|hugging|cu phap)/.test(q)) {
        const p = projectsData[1];
        sections.push(`**${p.title}** (${p.demoUrl})\n${p.description}\n\nĐiểm nổi bật:\n• ${p.highlights.join("\n• ")}`);
    }
    if (/(khung|avatar|frame|canvas|truyen thong)/.test(q)) {
        const p = projectsData[2];
        sections.push(`**${p.title}** (${p.demoUrl})\n${p.description}`);
    }
    if (/(kien truc|3d|bonsai|cay 3d|three|webgl|x-ray|xray|wireframe|camera|tay|mediapipe|cuon|scroll|6 hoi|lenis|gsap)/.test(q)) {
        sections.push(
            `Trang portfolio này chạy trên **một sân khấu WebGL Three.js r172 toàn màn hình duy nhất** đồng bộ với **Lenis Smooth Scroll + GSAP ScrollTrigger** qua **6 Hồi 3D liên tục** (Hero Portal → Đỉnh Lâm Đồng → Chòm sao FFT → Monolith Dự Án → Đảo Bonsai 4 Mùa + X-Ray Wireframe Hologram → Hoàng Hôn Cà Phê).\n\nCây Bonsai 3D gộp toàn bộ 67+ nhánh thành 1 draw call, tán lá & thời tiết chạy GPU InstancedMesh, tích hợp Camera AI MediaPipe Hands 100% cục bộ (giơ 1–4 ngón đổi mùa, nắm tay giữ góc nhìn).`
        );
    }
    if (/(ky nang|skill|cong nghe|tech|stack|ngon ngu|lap trinh)/.test(q)) {
        sections.push(`**Bộ kỹ năng công nghệ của Hồ Tiến Phát (Lake Fot):**\n• ${profileKnowledge.skills.join("\n• ")}`);
    }
    if (/(cv|resume|ho so|tuyen dung|hire|hoc van|hutech|truong|sinh vien|que|lam dong|ban than|gioi thieu)/.test(q)) {
        sections.push(
            `**${profileKnowledge.fullName} (${profileKnowledge.alias})**\n• Học vấn: ${profileKnowledge.university} (Sinh viên năm nhất)\n• Quê quán: ${profileKnowledge.hometown}\n• Triết lý: "${profileKnowledge.philosophy}"\n• CV PDF: Bạn có thể gõ "Xem CV" trong Spotlight hoặc bấm nút **Xem CV** để xem/tải trực tiếp ngay trên trang!`
        );
    }
    if (/(lab|archive|flashcard|toan|tieng anh|gdtx|github)/.test(q)) {
        const list = labArchiveProjects.map((item) => `• **${item.name}** (${item.url}) — ${item.description}`).join("\n");
        sections.push(`**Lab Archive (3 ứng dụng live bổ sung):**\n${list}\nGitHub: ${profileKnowledge.github}`);
    }
    if (/(lien he|contact|email|mail|donate|momo|ngan hang|vietinbank|ca phe|ung ho)/.test(q)) {
        sections.push(
            `**Thông tin liên hệ & ủng hộ cà phê:**\n• Email: ${profileKnowledge.email}\n• GitHub: ${profileKnowledge.github}\n• MoMo: ${profileKnowledge.momo}\n• Ngân hàng: ${profileKnowledge.bank}`
        );
    }
    if (/(nhac|music|playlist|laviem|spin|phep mau|con gi dep hon|fft|loi bai hat|soundtrack)/.test(q)) {
        const tracks = audioPlaylist.map((t, i) => `${i + 1}. ${t.title} — ${t.artist}`).join("\n");
        sections.push(
            `Trình phát Soundtrack sử dụng **Web Audio API AnalyserNode FFT** giúp sóng nhạc & cảnh 3D đập theo nhịp bass/mid/treble cùng Dynamic Island hiển thị lời bài hát:\n${tracks}`
        );
    }
    if (sections.length === 0 && /(du an|project|san pham|work|portfolio)/.test(q)) {
        const projList = projectsData.map((p) => `• **${p.number}. ${p.title}** — ${p.subtitle} (${p.isInternal ? "Hồi 05 trên trang" : p.demoUrl})`).join("\n");
        sections.push(`**4 dự án nổi bật của Hồ Tiến Phát (Lake Fot):**\n${projList}`);
    }

    if (sections.length > 0) {
        return sections.join("\n\n");
    }

    return `Xin chào! Mình là **AI Portfolio Concierge** của **${profileKnowledge.fullName} (${profileKnowledge.alias})** — ${profileKnowledge.role}, quê quán ${profileKnowledge.hometown}.\n\nBạn có thể hỏi mình về:\n• Các dự án thực tế (**Trợ Lý Giám Thị AI v5.0**, **Kỷ Luật Online**, **Tạo Khung Avatar**, **Bonsai 3D & Camera AI**)\n• **Kiến trúc 3D 6 Hồi** (Three.js + GSAP ScrollTrigger + Lenis)\n• **Lab Archive** (3 dự án live khác trên GitHub)\n• **Kỹ năng lập trình**, **Học vấn HUTECH**, **CV PDF** hoặc **Liên hệ / Donate**.`;
}

export function initCommandPalette({ scrollToTarget, audioEngine, world3D, uiActions }) {
    const modal = document.getElementById("commandPaletteModal");
    const backdrop = document.getElementById("cmdPaletteBackdrop");
    const input = document.getElementById("cmdPaletteInput");
    const resultsList = document.getElementById("cmdPaletteResults");
    const closeBtn = document.getElementById("cmdPaletteCloseBtn");
    const headerTrigger = document.getElementById("spotlightTriggerBtn");
    const tabSearchBtn = document.getElementById("cmdTabSearch");
    const tabAiBtn = document.getElementById("cmdTabAi");
    const searchPane = document.getElementById("cmdSearchPane");
    const aiPane = document.getElementById("cmdAiPane");
    const aiInput = document.getElementById("aiConciergeInput");
    const aiSendBtn = document.getElementById("aiConciergeSendBtn");
    const aiMessages = document.getElementById("aiConciergeMessages");
    const aiModeBadge = document.getElementById("aiConciergeBadge");
    const aiPromptChips = document.querySelectorAll(".ai-prompt-chip");

    if (!modal || !input || !resultsList) {
        return {
            open: () => {},
            close: () => {},
            switchTab: () => {},
            cancelPendingBonsaiInteractive: () => {}
        };
    }

    // Prevent Lenis from hijacking scroll inside command list & AI chat
    modal.setAttribute("data-lenis-prevent", "");
    resultsList.setAttribute("data-lenis-prevent", "");
    if (aiMessages) aiMessages.setAttribute("data-lenis-prevent", "");

    const aiEndpointMeta = document.querySelector('meta[name="fot-ai-endpoint"]');
    const rawAiEndpoint =
        (typeof window.FOT_AI_ENDPOINT === "string" && window.FOT_AI_ENDPOINT.trim()) ||
        (aiEndpointMeta && aiEndpointMeta.getAttribute("content")?.trim()) ||
        "";
    const configuredAiEndpoint = rawAiEndpoint.replace(/\/+$/, "");

    if (aiModeBadge) {
        aiModeBadge.textContent = configuredAiEndpoint ? "Cloudflare Gemini AI" : "Local Concierge Engine";
    }

    let isOpen = false;
    let currentTab = "search";
    let activeIdx = 0;
    let filteredItems = [];
    let previousFocusEl = null;
    let pendingBonsaiTimer = null;

    function cancelPendingBonsaiInteractive() {
        if (pendingBonsaiTimer !== null) {
            clearTimeout(pendingBonsaiTimer);
            pendingBonsaiTimer = null;
        }
    }

    function hasAnyBlockingOverlayOpen() {
        return Boolean(
            document.querySelector("#commandPaletteModal.open, #cvViewerModal.open, #playerPanel.open, #labArchiveDrawer.open") ||
            isGestureModalOpen()
        );
    }

    window.addEventListener("fot:navigate", cancelPendingBonsaiInteractive);
    window.addEventListener("fot:draweropen", cancelPendingBonsaiInteractive);
    window.addEventListener("fot:overlaychange", () => {
        if (hasAnyBlockingOverlayOpen()) {
            cancelPendingBonsaiInteractive();
        }
    });

    function buildCommandItems() {
        const items = [];

        // 1. Acts Navigation
        actsConfig.forEach((act) => {
            items.push({
                group: "Hành trình 3D (6 Hồi)",
                title: `Hồi ${act.code} — ${act.name}`,
                subtitle: `Độ sâu Z: ${act.zDepth}m`,
                icon: "fa-compass",
                keywords: `hoi ${act.code} ${act.name} ${act.id}`,
                run: () => scrollToTarget(`#${act.id}`)
            });
        });

        // 2. Quick Actions
        items.push(
            {
                group: "Thao tác nhanh",
                title: "Hỏi AI về Lake Fot",
                subtitle: "Mở trợ lý AI hỏi đáp dự án, kỹ năng & CV",
                icon: "fa-wand-magic-sparkles",
                keywords: "ai hoi gemini tro ly concierge chat",
                keepOpen: true,
                run: () => {
                    switchTab("ai");
                }
            },
            {
                group: "Thao tác nhanh",
                title: "Xem CV PDF trực tiếp",
                subtitle: "Mở trình xem CV Hồ Tiến Phát ngay trên trang",
                icon: "fa-file-pdf",
                keywords: "cv resume pdf ho so tuyen dung",
                run: () => uiActions.openCvModal()
            },
            {
                group: "Thao tác nhanh",
                title: "Mở Lab Archive (3 dự án GitHub khác)",
                subtitle: "Toán Flashcard • Tiếng Anh Ten • Tuyên Truyền GDTX",
                icon: "fa-flask",
                keywords: "lab archive toan flashcard tieng anh gdtx github",
                run: () => uiActions.openLabDrawer()
            },
            {
                group: "Thao tác nhanh",
                title: "Chuyển giao diện Dark Moss ↔ Light Theme",
                subtitle: "Đồng bộ cả giao diện lẫn bầu trời WebGL 3D",
                icon: "fa-circle-half-stroke",
                keywords: "theme sang toi dark light mau",
                run: () => uiActions.triggerThemeToggle()
            },
            {
                group: "Thao tác nhanh",
                title: "Bật / Tắt Chế độ X-Ray Wireframe Bonsai",
                subtitle: "Quét tia hologram khung dây trên cây Bonsai 3D",
                icon: "fa-cubes",
                keywords: "xray x-ray wireframe hologram bonsai 3d",
                run: () => {
                    scrollToTarget("#tree-3d-section");
                    world3D?.setXrayMode(!world3D.isXrayEnabled());
                }
            },
            {
                group: "Thao tác nhanh",
                title: "Bật Tương tác Tự do Cây Bonsai (OrbitControls)",
                subtitle: "Xoay, phóng to 360° tự do không bị cuộn trang",
                icon: "fa-hand-pointer",
                keywords: "orbit tuong tac tu do xoay cay 3d",
                run: () => {
                    cancelPendingBonsaiInteractive();
                    scrollToTarget("#tree-3d-section");
                    pendingBonsaiTimer = setTimeout(() => {
                        pendingBonsaiTimer = null;
                        if (!hasAnyBlockingOverlayOpen()) {
                            world3D?.setBonsaiInteractive(true);
                        }
                    }, 450);
                }
            },
            {
                group: "Thao tác nhanh",
                title: "Mở / Đóng Trình Phát Nhạc Soundtrack",
                subtitle: "Điều khiển playlist, FFT visualizer & Dynamic Island",
                icon: "fa-music",
                keywords: "nhac music soundtrack player drawer",
                run: () => (audioEngine.toggleDrawer ? audioEngine.toggleDrawer() : audioEngine.openDrawer())
            }
        );

        // 3. Projects
        projectsData.forEach((p) => {
            items.push({
                group: "Dự Án Nổi Bật",
                title: `${p.number}. ${p.title}`,
                subtitle: p.subtitle,
                icon: "fa-rocket",
                keywords: `${p.title} ${p.shortTitle} ${p.tags.join(" ")} ${p.description}`,
                run: () => {
                    if (p.isInternal) {
                        scrollToTarget(p.demoUrl);
                    } else {
                        window.open(p.demoUrl, "_blank", "noopener,noreferrer");
                    }
                }
            });
        });

        // 4. Lab Archive projects
        labArchiveProjects.forEach((lp) => {
            items.push({
                group: "Lab Archive",
                title: lp.name,
                subtitle: lp.tag,
                icon: lp.icon,
                keywords: `${lp.name} ${lp.tag} ${lp.description}`,
                run: () => window.open(lp.url, "_blank", "noopener,noreferrer")
            });
        });

        // 5. Playlist tracks
        audioPlaylist.forEach((song, idx) => {
            items.push({
                group: "Soundtrack Playlist",
                title: `Phát: ${song.title}`,
                subtitle: song.artist,
                icon: "fa-play-circle",
                keywords: `phat nhac ${song.title} ${song.artist}`,
                run: () => {
                    audioEngine.playTrackByIndex(idx);
                    audioEngine.openDrawer();
                }
            });
        });

        // 6. Shortcuts
        shortcutSections.forEach((sec) => {
            sec.shortcuts.forEach((sc) => {
                items.push({
                    group: `Liên Kết • ${sec.title}`,
                    title: sc.name,
                    subtitle: sc.url.replace(/^https?:\/\//, ""),
                    icon: sc.icon,
                    iconPrefix: sc.iconPrefixOverride || sec.iconPrefix || "fas",
                    keywords: `${sec.title} ${sc.name}`,
                    run: () => window.open(sc.url, "_blank", "noopener,noreferrer")
                });
            });
        });

        return items;
    }

    const allCommands = buildCommandItems();

    function switchTab(tab) {
        currentTab = tab === "ai" ? "ai" : "search";
        const isAi = currentTab === "ai";
        if (tabSearchBtn) {
            tabSearchBtn.classList.toggle("active", !isAi);
            tabSearchBtn.setAttribute("aria-selected", String(!isAi));
        }
        if (tabAiBtn) {
            tabAiBtn.classList.toggle("active", isAi);
            tabAiBtn.setAttribute("aria-selected", String(isAi));
        }
        if (searchPane) searchPane.classList.toggle("hidden", isAi);
        if (aiPane) aiPane.classList.toggle("hidden", !isAi);

        if (isAi) {
            setTimeout(() => aiInput?.focus(), 40);
        } else {
            if (!resultsList.children.length) renderResults(input.value);
            setTimeout(() => input.focus(), 40);
        }
    }

    function askAiFromSearchQuery(queryText) {
        const clean = String(queryText || "").trim();
        switchTab("ai");
        if (clean) {
            if (aiInput) aiInput.value = clean;
            submitAiQuestion(clean);
        }
    }

    function renderResults(queryRaw = "") {
        const q = normalizeText(queryRaw.trim());
        const matched = q
            ? allCommands.filter((item) => normalizeText(`${item.title} ${item.subtitle} ${item.keywords}`).includes(q))
            : allCommands.slice(0, 14);
        filteredItems = matched.slice(0, 16);

        activeIdx = 0;

        if (!filteredItems.length) {
            resultsList.innerHTML = `
                <div class="cmd-empty-state">
                    <p>Không thấy lệnh khớp "${escapeHtml(queryRaw)}".</p>
                    <button type="button" class="cmd-ask-ai-fallback" id="cmdFallbackAiBtn">
                        <i class="fas fa-wand-magic-sparkles" aria-hidden="true"></i> Hỏi AI Concierge về "${escapeHtml(queryRaw)}"
                    </button>
                </div>
            `;
            const fbBtn = document.getElementById("cmdFallbackAiBtn");
            if (fbBtn) {
                fbBtn.addEventListener("click", () => askAiFromSearchQuery(queryRaw));
            }
            return;
        }

        let currentGroup = "";
        let html = "";
        filteredItems.forEach((item, idx) => {
            if (item.group !== currentGroup) {
                currentGroup = item.group;
                html += `<div class="cmd-group-label">${escapeHtml(currentGroup)}</div>`;
            }
            const prefix = item.iconPrefix || "fas";
            html += `
                <button type="button" class="cmd-result-item ${idx === activeIdx ? "active" : ""}" data-idx="${idx}" aria-selected="${idx === activeIdx}">
                    <span class="cmd-result-icon"><i class="${prefix} ${escapeHtml(item.icon)}" aria-hidden="true"></i></span>
                    <span class="cmd-result-meta">
                        <span class="cmd-result-title">${escapeHtml(item.title)}</span>
                        <span class="cmd-result-sub">${escapeHtml(item.subtitle)}</span>
                    </span>
                    <span class="cmd-result-enter"><i class="fas fa-level-down-alt fa-rotate-90" aria-hidden="true"></i></span>
                </button>
            `;
        });
        resultsList.innerHTML = html;

        resultsList.querySelectorAll(".cmd-result-item").forEach((btn) => {
            btn.addEventListener("click", () => {
                const idx = parseInt(btn.getAttribute("data-idx"), 10);
                executeCommand(idx);
            });
            btn.addEventListener("mouseenter", () => {
                const idx = parseInt(btn.getAttribute("data-idx"), 10);
                setActiveIndex(idx);
            });
        });
    }

    function setActiveIndex(idx) {
        const btns = resultsList.querySelectorAll(".cmd-result-item");
        if (!btns.length) return;
        activeIdx = ((idx % btns.length) + btns.length) % btns.length;
        btns.forEach((b, i) => {
            const isSel = i === activeIdx;
            b.classList.toggle("active", isSel);
            b.setAttribute("aria-selected", String(isSel));
        });
        btns[activeIdx]?.scrollIntoView({ block: "nearest" });
    }

    function executeCommand(idx) {
        if (!filteredItems.length) {
            if (input.value.trim()) {
                askAiFromSearchQuery(input.value);
            }
            return;
        }
        const item = filteredItems[idx];
        if (!item) return;

        cancelPendingBonsaiInteractive();

        if (item.keepOpen) {
            item.run();
            return;
        }

        // Close palette FIRST so modal-open scroll lock is released before navigation or opening another modal
        close({ restoreFocus: false });
        item.run();
    }

    function open(initialTab = "search") {
        cancelPendingBonsaiInteractive();
        if (!isOpen) {
            previousFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }
        isOpen = true;
        modal.classList.add("open");
        modal.setAttribute("aria-hidden", "false");
        syncBodyModalLock();
        if (initialTab === "search") {
            input.value = "";
            renderResults("");
        }
        switchTab(initialTab);
    }

    function close({ restoreFocus = true } = {}) {
        if (!isOpen) return;
        isOpen = false;
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
        syncBodyModalLock();
        if (restoreFocus && previousFocusEl && previousFocusEl.isConnected) {
            previousFocusEl.focus();
        }
        previousFocusEl = null;
    }

    // AI Concierge message rendering (safe markdown bold + clean URL links + line breaks)
    function formatRichText(text) {
        return escapeHtml(text)
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/(https?:\/\/[^\s)<>"']+?)(?=[.,;:!?]*(?:\s|\)|$))/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
            .replace(/\n/g, "<br>");
    }

    function appendAiBubble(role, text, sourceTag = "") {
        if (!aiMessages) return null;
        const div = document.createElement("div");
        div.className = `ai-bubble ai-bubble-${role}`;
        div.innerHTML = `
            <div class="ai-bubble-content">${formatRichText(text)}</div>
            ${sourceTag ? `<div class="ai-bubble-meta">${escapeHtml(sourceTag)}</div>` : ""}
        `;
        aiMessages.appendChild(div);
        aiMessages.scrollTop = aiMessages.scrollHeight;
        return div;
    }

    let isAiBusy = false;
    async function submitAiQuestion(rawQ) {
        const question = String(rawQ || "").trim();
        if (!question || isAiBusy) return;
        isAiBusy = true;
        if (aiSendBtn) aiSendBtn.disabled = true;
        if (aiInput) aiInput.value = "";

        appendAiBubble("user", question);
        const loadingBubble = appendAiBubble("assistant", "Đang tổng hợp thông tin về Lake Fot...");

        let answer = "";
        let sourceTag = "Local Concierge Engine";

        try {
            if (configuredAiEndpoint) {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 12000);
                try {
                    const res = await fetch(configuredAiEndpoint, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ question }),
                        signal: controller.signal
                    });
                    if (res.ok) {
                        const data = await res.json();
                        if (data && typeof data.answer === "string" && data.answer.trim()) {
                            answer = data.answer.trim();
                            sourceTag = `Cloudflare Worker • ${data.model || "gemini-4-hydrogen"}`;
                        }
                    } else {
                        console.warn(`[AI Concierge] Worker HTTP ${res.status}, falling back locally.`);
                    }
                } catch (err) {
                    const reason = err?.name === "AbortError" ? "Timeout after 12s" : (err?.message || err);
                    console.warn("[AI Concierge] Worker unavailable, falling back locally:", reason);
                } finally {
                    clearTimeout(timer);
                }
            }

            if (!answer) {
                answer = localConciergeAnswer(question);
            }

            if (loadingBubble) {
                loadingBubble.innerHTML = `
                    <div class="ai-bubble-content">${formatRichText(answer)}</div>
                    <div class="ai-bubble-meta">${escapeHtml(sourceTag)}</div>
                `;
            }
            if (aiMessages) aiMessages.scrollTop = aiMessages.scrollHeight;
        } finally {
            isAiBusy = false;
            if (aiSendBtn) aiSendBtn.disabled = false;
        }
    }

    // Event bindings
    if (headerTrigger) {
        headerTrigger.addEventListener("click", () => open("search"));
    }
    const headerAiBtn = document.getElementById("headerAiTriggerBtn");
    if (headerAiBtn) {
        headerAiBtn.addEventListener("click", () => open("ai"));
    }
    if (backdrop) backdrop.addEventListener("click", () => close());
    if (closeBtn) closeBtn.addEventListener("click", () => close());
    if (tabSearchBtn) tabSearchBtn.addEventListener("click", () => switchTab("search"));
    if (tabAiBtn) tabAiBtn.addEventListener("click", () => switchTab("ai"));

    input.addEventListener("input", () => renderResults(input.value));
    input.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex(activeIdx + 1);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex(activeIdx - 1);
        } else if (e.key === "Enter") {
            e.preventDefault();
            executeCommand(activeIdx);
        }
    });

    if (aiSendBtn && aiInput) {
        aiSendBtn.addEventListener("click", () => submitAiQuestion(aiInput.value));
        aiInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitAiQuestion(aiInput.value);
            }
        });
    }
    aiPromptChips.forEach((chip) => {
        chip.addEventListener("click", () => {
            const q = chip.getAttribute("data-question") || chip.textContent;
            submitAiQuestion(q);
        });
    });

    // Global Ctrl+K / Cmd+K / Escape / "/" shortcuts
    window.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (isOpen) close();
            else open("search");
            return;
        }
        if (e.key === "Escape") {
            if (pendingBonsaiTimer !== null) {
                cancelPendingBonsaiInteractive();
            }
            if (isOpen) {
                e.preventDefault();
                e.stopImmediatePropagation();
                close();
                return;
            }
        }
        if (
            e.key === "/" &&
            !isOpen &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            !document.body.classList.contains("modal-open") &&
            !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) &&
            !document.activeElement?.isContentEditable
        ) {
            e.preventDefault();
            open("search");
        }
    });

    return { open, close, switchTab, cancelPendingBonsaiInteractive };
}
