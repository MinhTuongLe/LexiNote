# LexiNote Admin Dashboard — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `dashboard/` (đối chiếu với admin API tại `backend/src/dashboard/` và các service dùng chung ở `backend/src/client/`).  
> **Ngày rà soát đợt 2 (sau PR #54 / commit `7880665`):** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-25 (đã xử lý & verify **2/2 `P0`**, **17/17 `P1`**, **16/16 `P2`** và **5/7 `P3`**; `tsc -b && vite build` với `"strict": true`, `eslint .` và Vitest **10/10 file, 21/21 test** đều PASS; đã kiểm tra trực tiếp giao diện bằng browser subagent).

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất. |
| **`P1` (High)** | **0** | Đã xử lý hoàn tất. |
| **`P2` (Medium)** | **0** | Đã xử lý hoàn tất. |
| **`P3` (Low)** | **2** | Phụ thuộc quyết định nghiệp vụ backend cho cờ `autoEnrich`, `autoBackup` và `debugMode` (đồng bộ với `backend-backlog.md`). |

---

## Các hạng mục còn chờ quyết định nghiệp vụ (đồng bộ với `backend-backlog.md`)

- [ ] **`P3` `[UI-Only/Hardcode]` Cờ `autoEnrich` trong luồng batch import (`WordImportModal.tsx` / `words.service.ts`):** Chờ quyết định triển khai logic làm giàu tự động hay gỡ bỏ cờ ở backend.
- [ ] **`P3` `[UI-Only/Hardcode]` Cờ `autoBackup` và `debugMode` (`SystemConfigPage.tsx:391-423`, `config.service.ts`):** Hiện là metadata lưu DB, chưa gắn scheduler/logger runtime; chờ quyết định nghiệp vụ triển khai thực tế hoặc gỡ khỏi form.
