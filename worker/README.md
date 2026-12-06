# Lake Fot AI Concierge — Cloudflare Worker (`@google/genai`)

Proxy serverless tùy chọn cho nút **"Hỏi AI về Lake Fot"** bên trong Spotlight Command Palette (`Ctrl+K`).
Mọi khóa API (`GEMINI_API_KEY`) đều được giữ an toàn trên Cloudflare Workers Secrets — không bao giờ lộ ra frontend tĩnh.

## Triển khai trong 3 bước

```bash
cd worker
npm install
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Sau khi triển khai và nhận URL Worker (ví dụ `https://lakefot-ai-concierge.<your-subdomain>.workers.dev`), chỉ cần cập nhật thẻ `<meta>` trong `index.html`:

```html
<meta name="fot-ai-endpoint" content="https://lakefot-ai-concierge.<your-subdomain>.workers.dev">
```

> Nếu chưa triển khai Worker, Command Palette `Ctrl+K` vẫn hoạt động mượt mà với **Local Concierge Engine** dựa trên dữ liệu CV & dự án thật của Hồ Tiến Phát.
