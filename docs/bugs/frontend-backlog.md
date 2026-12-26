# LexiNote Frontend & Extension — Feature Backlog

> **Phạm vi:** `apps/frontend/` & `apps/extension/` phối hợp với `apps/backend/src/client/word/`.  
> **Cập nhật gần nhất:** 2026-12-26

---

## Tính năng mới (Backlog)

- [ ] **`P2` `[Missing-Feature]` Multi-Provider BYOK — Mở rộng AI Extract hỗ trợ thêm OpenAI, Groq, OpenRouter ngoài Google Gemini (`apps/backend/src/client/word/`, `apps/frontend/src/views/settings/SettingsPage.tsx`, `apps/extension/`):**
  - **Mục tiêu:** Hiện tại hệ thống chỉ nhận API key của Google Gemini (`X-Gemini-Api-Key`). Mở rộng để người dùng có thể chọn provider cá nhân khác (ví dụ OpenAI, Groq free tier, OpenRouter OpenAI-compatible) và nhập API key tương ứng cho tính năng `AI Smart Word Extraction` (và dịch ngữ cảnh trên Extension).
  - **Phạm vi triển khai dự kiến:**
    - **Backend (`ai-extract.dto.ts`, `word.controller.ts`, `word.service.ts`, `main.ts`):** Thêm field `provider` (`gemini` | `openai` | `groq` | `openrouter`, mặc định `gemini`), allowlist model theo từng provider, chấp nhận header tổng quát `X-AI-Api-Key` (giữ tương thích ngược với `X-Gemini-Api-Key`), tuyệt đối không log key và giữ fallback về server key / heuristic cục bộ.
    - **Frontend & Extension Settings:** Cho phép chọn Provider + Model tương ứng + nhập/ẩn-hiện/xóa key lưu cục bộ (`localStorage` / `chrome.storage.local`), đồng bộ qua `web-bridge` 1 chạm.
    - **UI, i18n & Test:** Cập nhật badge nguồn trích xuất hiển thị đúng provider/model, đầy đủ bản dịch EN/VI, unit test backend/frontend/extension và E2E kiểm chứng.
