import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `Bạn là AI Portfolio Concierge chính thức cho trang cá nhân của Hồ Tiến Phát (Lake Fot).
Trả lời ngắn gọn, thân thiện, chuẩn xác bằng tiếng Việt (hoặc tiếng Anh nếu người hỏi dùng tiếng Anh). Không bịa đặt thông tin không có trong hồ sơ dưới đây:
- Họ tên: Hồ Tiến Phát (Lake Fot / Fot), quê quán Lâm Đồng, Việt Nam.
- Học vấn: Sinh viên năm nhất ngành Công nghệ Thông tin, Trường Đại học Công nghệ TP.HCM (HUTECH).
- Triết lý: "Xây dựng công cụ web từ nhu cầu thực tế", bắt đầu làm sản phẩm phục vụ nhà trường từ lớp 12.
- Dự án nổi bật:
  1. Trợ Lý Giám Thị AI v5.0 (giamthi.vercel.app): Offline-first PWA + IndexedDB, đồng bộ đa thiết bị Host/Client qua MQTT & WebRTC P2P, gợi ý học sinh & cảnh báo tái phạm cục bộ 0đ, xuất ảnh 16:9 tối ưu Zalo/Messenger, in A4 tự ngắt trang, backup Google Drive 0đ.
  2. Kỷ Luật Online (kyluatonline.vercel.app): Nhập liệu tốc độ cao theo cú pháp rút gọn (tên, lớp, lỗi + Enter), đồng bộ trực tiếp vào Excel (backend chạy Hugging Face Space).
  3. Tạo Khung Avatar Truyền Thông (hotienphat.github.io/frame/): Trình ghép khung ảnh HTML5 Canvas API độ phân giải cao cho CLB Truyền thông.
  4. 3D Seasons Bonsai & Camera AI (fotfolio.vercel.app): Portfolio 3D cuộn liên tục 6 Hồi bằng Three.js r172, GSAP ScrollTrigger, Lenis, Web Audio API FFT, chế độ X-Ray Wireframe Hologram & Camera AI MediaPipe Hands 100% cục bộ.
  5. Lab Archive trên GitHub: Toán Flashcard (toanflashcard.vercel.app), Tiếng Anh Ten (tienganh-ten.vercel.app), Tuyên Truyền GDTX (tuyentruyengdtx.vercel.app).
- Kỹ năng: JavaScript ES6+, HTML5/CSS3, Three.js/WebGL/GLSL, GSAP, Lenis, PWA/IndexedDB/WebRTC/MQTT, React, Node.js, Python, Cloudflare Workers, Vercel.
- Liên hệ: Email tienfot208@gmail.com | GitHub github.com/hotienphat | MoMo 0376178578 | VietinBank 105882966120 (HỒ TIẾN PHÁT).`;

const MAX_BODY_BYTES = 8192;
const textEncoder = new TextEncoder();

function normalizeOrigin(value) {
    return String(value || "").trim().replace(/\/+$/, "");
}

function parseAllowedOrigins(allowedRaw) {
    return String(allowedRaw || "")
        .split(",")
        .map((s) => normalizeOrigin(s))
        .filter(Boolean);
}

function isOriginAllowed(origin, allowed) {
    if (!origin) return true;
    if (allowed.includes("*")) return true;
    return allowed.includes(normalizeOrigin(origin));
}

function buildCorsHeaders(origin, allowed) {
    const headers = {
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Vary": "Origin"
    };
    if (origin && isOriginAllowed(origin, allowed)) {
        headers["Access-Control-Allow-Origin"] = allowed.includes("*") ? "*" : origin;
    } else if (!origin && allowed.length > 0) {
        headers["Access-Control-Allow-Origin"] = allowed[0];
    }
    return headers;
}

function jsonResponse(payload, status, corsHeaders) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            ...corsHeaders
        }
    });
}

export default {
    async fetch(request, env, ctx) {
        const origin = (request.headers.get("Origin") || "").trim();
        const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
        const originAllowed = isOriginAllowed(origin, allowedOrigins);
        const corsHeaders = buildCorsHeaders(origin, allowedOrigins);

        if (origin && !originAllowed) {
            return jsonResponse({ error: "Origin not allowed." }, 403, corsHeaders);
        }

        if (request.method === "OPTIONS") {
            return new Response(null, { status: 204, headers: corsHeaders });
        }

        const url = new URL(request.url);
        if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
            return jsonResponse({ ok: true, service: "lakefot-ai-concierge", model: "gemini-4-hydrogen" }, 200, corsHeaders);
        }

        if (request.method !== "POST") {
            return jsonResponse({ error: "Method Not Allowed. Use POST with { question }." }, 405, corsHeaders);
        }

        const declaredLength = Number(request.headers.get("content-length"));
        if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
            return jsonResponse({ error: "Payload too large." }, 413, corsHeaders);
        }

        let rawBody;
        try {
            rawBody = await request.text();
        } catch {
            return jsonResponse({ error: "Unable to read request body." }, 400, corsHeaders);
        }

        if (textEncoder.encode(rawBody).byteLength > MAX_BODY_BYTES) {
            return jsonResponse({ error: "Payload too large." }, 413, corsHeaders);
        }

        let body;
        try {
            body = JSON.parse(rawBody);
        } catch {
            return jsonResponse({ error: "Invalid JSON body." }, 400, corsHeaders);
        }

        const question = typeof body?.question === "string" ? body.question.trim() : "";
        if (!question || question.length > 600) {
            return jsonResponse({ error: "Question must be between 1 and 600 characters." }, 400, corsHeaders);
        }

        if (!env.GEMINI_API_KEY) {
            console.error(JSON.stringify({ event: "missing_secret", secret: "GEMINI_API_KEY" }));
            return jsonResponse({ error: "GEMINI_API_KEY secret is not configured on Worker." }, 503, corsHeaders);
        }

        const requestId = crypto.randomUUID();
        const startedAt = Date.now();
        const timeoutMs = 10500;
        let timeoutId = null;

        try {
            const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
            const interaction = await Promise.race([
                ai.interactions.create({
                    model: "gemini-4-hydrogen",
                    system_instruction: SYSTEM_INSTRUCTION,
                    input: question,
                    store: false
                }),
                new Promise((_, reject) => {
                    timeoutId = setTimeout(() => {
                        const err = new Error(`Upstream Gemini timeout after ${timeoutMs}ms`);
                        err.name = "TimeoutError";
                        reject(err);
                    }, timeoutMs);
                })
            ]);

            if (interaction?.status === "failed") {
                const detail = Array.isArray(interaction?.errors) && interaction.errors[0]?.message
                    ? interaction.errors[0].message
                    : "Gemini interaction returned failed status";
                return jsonResponse(
                    {
                        error: "AI upstream returned failed interaction",
                        detail,
                        requestId
                    },
                    502,
                    corsHeaders
                );
            }

            let extracted = (interaction?.output_text || "").trim();
            if (!extracted && Array.isArray(interaction?.outputs)) {
                extracted = interaction.outputs
                    .filter((part) => part && typeof part.text === "string")
                    .map((part) => part.text.trim())
                    .filter(Boolean)
                    .join("\n")
                    .trim();
            }

            const answer = extracted ||
                "Mình chưa nhận được phản hồi từ Gemini. Bạn thử hỏi lại cụ thể hơn nhé!";

            console.log(JSON.stringify({
                event: "concierge_success",
                requestId,
                model: "gemini-4-hydrogen",
                durationMs: Date.now() - startedAt
            }));

            return jsonResponse({ answer, model: "gemini-4-hydrogen", requestId }, 200, corsHeaders);
        } catch (err) {
            const durationMs = Date.now() - startedAt;
            const isTimeout = err instanceof Error && err.name === "TimeoutError";
            console.error(JSON.stringify({
                event: isTimeout ? "concierge_timeout" : "concierge_error",
                requestId,
                durationMs,
                message: err instanceof Error ? err.message : String(err)
            }));
            return jsonResponse(
                { error: isTimeout ? "AI Concierge phản hồi chậm. Vui lòng thử lại sau." : "AI Concierge tạm thời bận. Vui lòng thử lại sau.", requestId },
                isTimeout ? 504 : 502,
                corsHeaders
            );
        } finally {
            if (timeoutId) clearTimeout(timeoutId);
        }
    }
};
