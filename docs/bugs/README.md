# Bug Log & Improvement Backlog (`docs/bugs/`)

Thư mục này lưu toàn bộ danh sách lỗi, thiếu sót API mapping, vấn đề UI/UX và hiệu năng cần xử lý dần cho monorepo LexiNote.

---

## Danh sách file backlog hiện có

| File | Phạm vi | Mô tả |
| --- | --- | --- |
| [frontend-backlog.md](frontend-backlog.md) | `apps/frontend/` · `apps/extension/` ↔ `apps/backend/src/client/` | Hạng mục tính năng mới: mở rộng Multi-Provider BYOK (OpenAI, Groq, OpenRouter ngoài Gemini). |

> Toàn bộ báo cáo rà soát, backlog đợt 1 & đợt 2 (`dashboard-backlog.md`, `backend-backlog.md`, `frontend-functionality-audit.md`, `frontend-e2e-bug-report.md`, `dashboard-e2e-bug-report.md`) và tính năng BYOK Gemini API Key trước đó đều đã hoàn thành 100%, kiểm chứng và được dọn gọn khỏi repo để tránh nhiễu ngữ cảnh.

---

## Quy ước ghi log & bảo trì

1. **Mức độ ưu tiên:**
   - `P0` — Critical: Crash, mất dữ liệu, hỏng luồng học/đăng nhập chính, vỡ hình ảnh/UI nghiêm trọng.
   - `P1` — High: Sai/thiếu API mapping, lỗi logic đáng kể, lag/performance rõ rệt, tràn layout mobile.
   - `P2` — Medium: Không đồng nhất UI/CSS, thiếu i18n, thiếu accessibility cơ bản.
   - `P3` — Low: Dọn nợ kỹ thuật, refactor, tối ưu bổ sung.
2. **Nhãn phân loại:** `[Security]` · `[Data-Integrity]` · `[API/Mapping]` · `[Logic/Bug]` · `[Error-Handling]` · `[UI-Only/Hardcode]` · `[No-Op]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`.
3. **Khi fix xong một task (đã code + test logic/script/e2e & verify UI nếu có):**
   - **Xóa hẳn** task đó khỏi file backlog (không giữ lại mục `[x]`) để backlog luôn gọn và chỉ chứa các việc chưa làm.
   - Nếu toàn bộ mục trong một file backlog đã hoàn thành, xóa file đó và cập nhật lại bảng ở file này.
