# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Remaining Open Items)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/`).  
> **Ngày rà soát gốc:** 2026-11-28  
> **Ngày dọn các task đã hoàn thành (P3 → P0):** 2026-11-29  

### Quy ước nhãn phân loại
- **Mức độ ưu tiên:** `P0` (Critical), `P1` (High), `P2` (Medium), `P3` (Low).
- **Nhóm vấn đề:** `[API/Mapping]` · `[CSS/Consistency]` · `[Tooling]`

---

## 1. Cấu trúc gốc `frontend/`

### `frontend/package.json`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` xung đột với `typescript-eslint@^8.56.1` (`peer typescript@">=4.8.4 <6.0.0"`), khiến `npm install` lỗi `ERESOLVE` nếu không thêm `--legacy-peer-deps`.
- [ ] **`P2` `[Tooling]` Thiếu test runner & script test:** Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` dùng `vitest` + `@testing-library/jest-dom`, nhưng `package.json` chưa cài `vitest`, `@testing-library/*`, `jsdom` và chưa có script `"test"` + cấu hình trong `vite.config.ts`.

---

## 2. `frontend/src/views/stats/`

### `StatsPage.css`
- [ ] **`P2` `[CSS/Consistency]` Tách nhỏ file `StatsPage.css` (~3,260 dòng) & dọn các selector lặp lại:** Các xung đột `@keyframes` (`popIn`, `slideUp`, `shimmer`, `float`) đã được xử lý, nhưng còn hơn 25 selector bị khai báo lặp lại nhiều lần trong cùng file (`.activity-diary`, `.activity-main-grid`, `.goal-card-v2`, `.fun-stat-card`, `.daily-tip-card`, `.multi-segment-bar`, `.type-insight-card-v2`...). Nên tách dần thành CSS theo từng sub-component hoặc CSS Modules.

---

## 3. Dọn dẹp Backend API dư thừa (tùy chọn)

- [ ] **`P3` `[API/Mapping]` Endpoint chưa dùng ở client:** Backend còn `POST /reviews/game-session` (`MatchGame` đang dùng `POST /games/session`) và `GET /words/:id` chưa được frontend gọi; cân nhắc giữ lại cho tương lai hoặc gỡ bỏ nếu không còn dùng.
