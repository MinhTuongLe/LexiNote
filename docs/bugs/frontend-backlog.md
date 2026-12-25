# LexiNote Frontend — Feature & Improvement Backlog

> **Phạm vi:** `frontend/` (Client Web) phối hợp với `backend/src/client/` khi cần mở rộng API.  
> **Cập nhật gần nhất:** 2026-12-26

---

## Tính năng mới (Backlog)

- [ ] **`P2` `[Missing-Feature]` BYOK — Cho phép người dùng tự nhập Gemini API Key trong Client Settings (`frontend/src/views/settings/SettingsPage.tsx`, `frontend/src/components/AiExtractModal.tsx`, `backend/src/client/word/`):**
  - **Mục tiêu:** Để người dùng tự nhập Gemini API Key cá nhân dùng cho tính năng `AI Smart Word Extraction` thay vì dùng API key phía server của admin.
  - **Phạm vi triển khai dự kiến:**
    - **Frontend Settings:** Thêm mục cấu hình AI (nhập/ẩn-hiện/xóa Gemini API Key + chọn model như `gemini-2.5-flash` / `gemini-2.5-flash-lite`, kèm link lấy key miễn phí từ Google AI Studio và hướng dẫn lưu trên trình duyệt `localStorage` hoặc mã hóa lưu DB tùy chốt khi làm).
    - **Frontend `AiExtractModal`:** Hiển thị badge nguồn trích xuất (`Gemini AI` vs `Heuristic`), có nút dẫn nhanh sang Settings khi chưa nhập key, gửi key người dùng qua header `X-Gemini-Api-Key` (hoặc payload) khi gọi `POST /api/v1/client/words/ai-extract`.
    - **Backend (`word.controller.ts`, `word.service.ts`, `main.ts`):** Whitelist header `X-Gemini-Api-Key` trong CORS, ưu tiên dùng key người dùng gửi lên (tuyệt đối không log key), fallback về `GEMINI_API_KEY` server (nếu có) hoặc bộ trích xuất heuristic cục bộ khi trống/lỗi.
    - **i18n & Test:** Đầy đủ bản dịch EN/VI (`settings.json`, `ai_extract.json`), unit test backend & Vitest frontend, và kiểm tra trực tiếp trên browser.
