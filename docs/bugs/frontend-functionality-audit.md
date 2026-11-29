# LexiNote Frontend Functionality Audit (Remaining Open Items)

Ngày rà soát gốc: 2026-10-18  
Ngày dọn các task đã hoàn thành: 2026-11-29  
Phạm vi: `frontend/`, đối chiếu với client API và DTO/service tương ứng trong `backend/`.  
> Xem thêm backlog chi tiết tại [`frontend-backlog.md`](frontend-backlog.md).

---

## 1. Các vấn đề còn tồn đọng

### P1 — Profile: phần mở rộng bảo mật nâng cao (tùy scope)

- Chưa có quản lý phiên đăng nhập/thiết bị (`active sessions / revoke other sessions`) và luồng đổi email kèm xác thực.

### P2 — Frontend test infrastructure chưa hoàn chỉnh

Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` import Vitest, nhưng:

- `frontend/package.json` chưa có script `test`.
- `frontend/package.json` chưa khai báo `vitest` và `@testing-library/*` trong `devDependencies`.
- `frontend/vite.config.ts` chưa có test config/setup.

---

## 2. Acceptance checklist còn lại

- [ ] Unit/component tests chạy được từ `frontend` bằng một command duy nhất (`vitest`).
