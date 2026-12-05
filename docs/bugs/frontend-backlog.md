# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát đợt 2 (sau PR #53 / commit `6b295cc`):** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn **3/3 `P0`**, **10/11 `P1`**, **20 `P2`** và **11 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix frontend run build` (`tsc -b && vite build`) & `npm --prefix frontend run lint` (`eslint .`) đều **PASS**; toàn bộ namespace locale `en` và `vi` đồng bộ 100%.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 3/3 hạng mục. |
| **`P1` (High)** | **1** | Xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`. |
| **`P2` (Medium)** | **2** | Cài Vitest test runner & script `"test"`; tách nhỏ `StatsPage.css` (~3,260 dòng lặp selector). |
| **`P3` (Low)** | **2** | Dọn lockfile kép (`package-lock.json` vs `yarn.lock`); rà soát endpoint backend dư phía client (`POST /reviews/game-session`, `GET /words/:id`). |

### Quy ước nhãn phân loại
`[API/Mapping]` · `[Logic/Bug]` · `[UI-Only/Hardcode]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## 1. Cấu trúc gốc & Tooling (`frontend/`)

### `frontend/package.json`, `frontend/vite.config.ts`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` xung đột với `typescript-eslint@^8.56.1` (`peer typescript@">=4.8.4 <6.0.0"`), khiến `npm install` lỗi `ERESOLVE` nếu không thêm `--legacy-peer-deps`.
- [ ] **`P2` `[Tooling]` Thiếu test runner & script test:** Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` dùng `vitest` + `@testing-library/jest-dom`, nhưng `package.json` chưa cài `vitest`, `@testing-library/*`, `jsdom` và chưa có script `"test"` + cấu hình trong `vite.config.ts` (`StreakCard.spec.tsx` đã được sửa sẵn).
- [ ] **`P3` `[Tooling]` Tồn tại song song 2 lockfile (`package-lock.json` và `yarn.lock`):** Dễ gây lệch version giữa các môi trường. Chọn 1 package manager và xóa file thừa.

---

## 2. Stats (`frontend/src/views/stats/`)

- [ ] **`P2` `[CSS/Consistency]` Tách nhỏ `StatsPage.css` (~3,260 dòng) & dọn hơn 25 selector khai báo lặp lại:** Các selector như `.activity-diary`, `.activity-main-grid`, `.goal-card-v2`, `.fun-stat-card`, `.daily-tip-card`, `.multi-segment-bar`, `.type-insight-card-v2` đang lặp nhiều lần. Nên tách theo sub-component hoặc CSS Modules.

---

## 3. Dọn dẹp Backend API dư thừa phía Client (tùy chọn)

- [ ] **`P3` `[API/Mapping]` Endpoint chưa dùng ở client:** Backend còn `POST /reviews/game-session` (`MatchGame` đang dùng `POST /games/session`) và `GET /words/:id` chưa được frontend gọi; cân nhắc gỡ bỏ hoặc chuẩn hóa.

---

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1`):** Xử lý xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`.
2. **Đợt 2 (`P2`–`P3`):** Cài đặt Vitest + script `"test"`, tách nhỏ `StatsPage.css`, và dọn lockfile kép.
