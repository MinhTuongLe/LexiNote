# Bug Log & Improvement Backlog (`docs/bugs/`)

Thư mục này lưu toàn bộ danh sách lỗi, thiếu sót API mapping, vấn đề UI/UX và hiệu năng cần xử lý dần cho monorepo LexiNote.

---

## Danh sách file backlog hiện có

| File | Phạm vi | Mô tả |
| --- | --- | --- |
| [frontend-backlog.md](frontend-backlog.md) | `frontend/` (Client Web) | Báo cáo rà soát đợt 2 theo cấu trúc thư mục `frontend/` (P0–P3). |
| [frontend-functionality-audit.md](frontend-functionality-audit.md) | `frontend/` ↔ `backend/src/client/` | Hạng mục mở rộng bảo mật Profile còn tồn đọng từ đợt kiểm toán chức năng trước. |
| [dashboard-backlog.md](dashboard-backlog.md) | `dashboard/` (Admin Dashboard) | Báo cáo rà soát đợt 2 sau PR #54 theo cấu trúc thư mục `dashboard/` (P0–P3). |
| [backend-backlog.md](backend-backlog.md) | `backend/` (NestJS + Prisma API) | Báo cáo rà soát bảo mật, toàn vẹn dữ liệu, logic, hiệu năng & tooling toàn bộ `backend/` (P0–P3). |

> Các báo cáo đã hoàn thành 100% ở các đợt trước (`frontend-e2e-bug-report.md` 12/12 bug, `dashboard-e2e-bug-report.md` 13/13 bug, backlog dashboard đợt 1 ở PR #54) đã được dọn gọn khỏi repo để tránh nhiễu ngữ cảnh.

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
