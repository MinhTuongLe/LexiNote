# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát đợt 2 (sau PR #53 / commit `6b295cc`):** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn **3/3 `P0`**, **10/11 `P1`**, **14 `P2`** và **5 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix frontend run build` (`tsc -b && vite build`) & `npm --prefix frontend run lint` (`eslint .`) đều **PASS**; `en` vs `vi` JSON đạt 538/538 key đồng nhất.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 3/3 hạng mục. |
| **`P1` (High)** | **1** | Xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`. |
| **`P2` (Medium)** | **8** | Thiếu Vitest runner & sửa `StreakCard.spec.tsx`; tách `StatsPage.css` (~3,260 dòng lặp selector); A11y cho `WordForm`/`ActivityDetail`/`SettingsPage`; i18n cho `AchievementsSection` & enum `DeckDetailModal`/`DecksPage`. |
| **`P3` (Low)** | **8** | Dọn `framer-motion` không dùng, lockfile kép, endpoint backend dư, các kiểm tra client DTO nhỏ và A11y/i18n phụ (`Navbar`, `Library`, `Auth`, `TypesDetail`). |

### Quy ước nhãn phân loại
`[API/Mapping]` · `[Logic/Bug]` · `[UI-Only/Hardcode]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## 1. Cấu trúc gốc & Tooling (`frontend/`)

### `frontend/package.json`, `frontend/vite.config.ts`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` xung đột với `typescript-eslint@^8.56.1` (`peer typescript@">=4.8.4 <6.0.0"`), khiến `npm install` lỗi `ERESOLVE` nếu không thêm `--legacy-peer-deps`.
- [ ] **`P2` `[Tooling]` Thiếu test runner & script test:** Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` dùng `vitest` + `@testing-library/jest-dom`, nhưng `package.json` chưa cài `vitest`, `@testing-library/*`, `jsdom` và chưa có script `"test"` + cấu hình trong `vite.config.ts`.
- [ ] **`P3` `[Tooling]` Dependency `framer-motion` không còn được dùng (`package.json:14`, `vite.config.ts:15`):** Được khai báo và tách chunk `vendor-motion` nhưng có 0 import trong `frontend/src/`. Cần gỡ khỏi `package.json` và `vite.config.ts`.
- [ ] **`P3` `[Tooling]` Tồn tại song song 2 lockfile (`package-lock.json` và `yarn.lock`):** Dễ gây lệch version giữa các môi trường. Chọn 1 package manager và xóa file thừa.

---

## 2. Shared Components (`frontend/src/components/`)

- [ ] **`P2` `[A11y/UX]` `WordForm.tsx` thiếu liên kết `htmlFor`/`id`, `CuteSelect` không disable khi submit, thiếu giới hạn độ dài DTO (`WordForm.tsx:82-147`):** Cần gắn `useId()` cho `<label>`/`<input>`, thêm prop `disabled` cho `CuteSelect`, và ràng buộc `maxLength` (word 200, phonetic 100, audioUrl 500, tối đa 20 synonyms/antonyms).
- [ ] **`P3` `[A11y/UX]` `Navbar.tsx` hardcode `aria-label="Go to dashboard"` & dropdown thiếu ARIA menu (`Navbar.tsx:119, 145-176`):** Cần dịch `aria-label` và bổ sung `role="menu"`, `role="menuitem"`, `type="button"`.

---

## 3. Auth Views (`frontend/src/views/auth/`)

- [ ] **`P3` `[Hardcode/i18n]` Nút ẩn/hiện mật khẩu hardcode `aria-label` tiếng Anh & thiếu `htmlFor`/`id` (`Login.tsx:101`, `ForgotPassword.tsx:156,178`, `ProfilePage.tsx:292,308,324`):** Dùng `t('auth.hide_password')` / `t('auth.show_password')` như `Register.tsx` và gắn `htmlFor`/`id` cho toàn bộ form.
- [ ] **`P3` `[Logic/Bug]` Thiếu validate client khớp DTO ở `Register` & `ForgotPassword` (`Register.tsx:30-37,67-73`, `ForgotPassword.tsx:59-70`):** Chưa kiểm tra `fullName.trim().length >= 2` và `resetCode.length === 6` trước khi gửi API.

---

## 4. Decks, Library & Settings (`frontend/src/views/`)

- [ ] **`P2` `[Hardcode/i18n]` Hiển thị raw enum `word.type` và `deck.category` (`DeckDetailModal.tsx:137`, `DecksPage.tsx:121`):** `word.type` và `deck.category` (`IT_TECH`) chưa qua hàm dịch.
- [ ] **`P2` `[A11y/UX]` Toggle/input trong `SettingsPage` & `LanguageSettingsPage` thiếu `aria-label`/`htmlFor` (`SettingsPage.tsx:138-191`, `LanguageSettingsPage.tsx:146-155`):** (Đã sửa flush `monthlyGoalDays` khi unmount và rollback ngôn ngữ khi lỗi.)
- [ ] **`P3` `[A11y/UX]` Ô tìm kiếm `Library.tsx` thiếu `aria-label` & nút reset tiến độ dùng nhầm label `profile.reset_data` (`Library.tsx:338-343, 390`):** Bổ sung `aria-label` và key dịch `library.reset_progress` riêng.

---

## 5. Stats (`frontend/src/views/stats/`)

- [ ] **`P2` `[CSS/Consistency]` Tách nhỏ `StatsPage.css` (~3,260 dòng) & dọn hơn 25 selector khai báo lặp lại:** Các selector như `.activity-diary`, `.activity-main-grid`, `.goal-card-v2`, `.fun-stat-card`, `.daily-tip-card`, `.multi-segment-bar`, `.type-insight-card-v2` đang lặp nhiều lần. Nên tách theo sub-component hoặc CSS Modules.
- [ ] **`P2` `[Hardcode/i18n]` Tiêu đề & mô tả thành tựu bị hardcode tiếng Anh từ backend (`AchievementsSection.tsx:80,87`):** Map theo `t(\`stats.achievements.${item.id}.title\`, item.title)` và bổ sung nút Retry khi `isError` (cả ở `LeaderboardSection.tsx:75-79`).
- [ ] **`P2` `[A11y/UX]` Nested button trong month picker, nút mũi tên thiếu `aria-label`, avatar thiếu `onError` (`ActivityDetail.tsx:131-135, 174-235`):** Tách trigger mở popup thành `<button>` ngang hàng với popup thay vì bọc ngoài; thêm `aria-label` cho nút tháng trước/sau và `onError` fallback cho ảnh avatar.
- [ ] **`P2` `[Tooling]` Unit test `StreakCard.spec.tsx` bị hỏng (`StreakCard.spec.tsx:14-23`):** Thiếu prop bắt buộc `onClick`, assert key `'stats.streak_days'` không tồn tại (component dùng `'stats.days'`), và assert đồng bộ `'5'` trong khi `CountUp` khởi đầu từ `0`.
- [ ] **`P3` `[Logic/Bug]` `"Top Strength"` hiển thị ngẫu nhiên khi mọi loại từ đều 0% mastered (`TypesDetail.tsx:54-58`):** Cần thêm tiêu chí phụ `(learning / total)` và `total` khi sort `sortedTypes`.

---

## 6. Dọn dẹp Backend API dư thừa phía Client (tùy chọn)

- [ ] **`P3` `[API/Mapping]` Endpoint chưa dùng ở client:** Backend còn `POST /reviews/game-session` (`MatchGame` đang dùng `POST /games/session`) và `GET /words/:id` chưa được frontend gọi; cân nhắc gỡ bỏ hoặc chuẩn hóa.

---

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1` còn lại):** Xử lý xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`.
2. **Đợt 2 (`P2`–`P3`):** Cài Vitest + sửa `StreakCard.spec.tsx`, tách `StatsPage.css`, hoàn thiện A11y (`WordForm`/`ActivityDetail`/`SettingsPage`) & i18n (`AchievementsSection`/`Decks`), và dọn `framer-motion`/lockfile.
