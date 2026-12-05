# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát đợt 2 (sau PR #53 / commit `6b295cc`):** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn toàn bộ **3/3 `P0`**, **10/11 `P1`**, **4 `P2`** và **2 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix frontend run build` (`tsc -b && vite build`) & `npm --prefix frontend run lint` (`eslint .`) đều **PASS**; `en` vs `vi` JSON đạt 538/538 key đồng nhất.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 3/3 hạng mục. |
| **`P1` (High)** | **1** | Xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`. |
| **`P2` (Medium)** | **19** | Thiếu Vitest runner; `StatsPage.css` ~3,260 dòng lặp selector; `Modal`/`CuteSelect` Escape chồng nhau; `ActivityDetail`/`StudyMode` nested button; timezone mismatch ở weekly tracker; i18n/a11y/edge cases ở `WordImport`, `DeckDetailModal`, `MatchGame`, `ProfilePage`, `SettingsPage`, `Stats`. |
| **`P3` (Low)** | **11** | Dọn `framer-motion` không dùng, lockfile kép, favicon 520 KB, endpoint backend dư, các kiểm tra client DTO nhỏ và A11y/i18n phụ. |

### Quy ước nhãn phân loại
`[API/Mapping]` · `[Logic/Bug]` · `[UI-Only/Hardcode]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## 1. Cấu trúc gốc & App Shell (`frontend/`, `frontend/src/`)

### `frontend/package.json`, `frontend/vite.config.ts`, `frontend/index.html`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` xung đột với `typescript-eslint@^8.56.1` (`peer typescript@">=4.8.4 <6.0.0"`), khiến `npm install` lỗi `ERESOLVE` nếu không thêm `--legacy-peer-deps`.
- [ ] **`P2` `[Tooling]` Thiếu test runner & script test:** Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` dùng `vitest` + `@testing-library/jest-dom`, nhưng `package.json` chưa cài `vitest`, `@testing-library/*`, `jsdom` và chưa có script `"test"` + cấu hình trong `vite.config.ts`.
- [ ] **`P3` `[Tooling]` Dependency `framer-motion` không còn được dùng (`package.json:14`, `vite.config.ts:15`):** Được khai báo và tách chunk `vendor-motion` nhưng có 0 import trong `frontend/src/`. Cần gỡ khỏi `package.json` và `vite.config.ts`.
- [ ] **`P3` `[Tooling]` Tồn tại song song 2 lockfile (`package-lock.json` và `yarn.lock`):** Dễ gây lệch version giữa các môi trường. Chọn 1 package manager và xóa file thừa.
- [ ] **`P3` `[Performance]` Favicon dùng PNG 520 KB thay vì SVG 9.5 KB (`index.html:5`):** `<link rel="icon" href="/logo.png" />` tải 520 KB dù đã có sẵn `frontend/public/favicon.svg` (9.5 KB). Chuyển sang `/favicon.svg` và nén lại `logo.png`.

### `frontend/src/App.tsx`
- [ ] **`P2` `[Logic/Bug]` Race đồng bộ ngôn ngữ ở `SettingsPage` (`views/settings/SettingsPage.tsx:59-62`):** `SettingsPage` gọi `i18n.changeLanguage(lng)` trước khi `PATCH /settings` thành công và không rollback khi lỗi (đã chuẩn hóa so sánh `resolvedLanguage.slice(0, 2)` ở `App.tsx`).

---

## 2. Store, Types & Utilities (`frontend/src/store/`, `types/`, `utils/`)

### `frontend/src/store/apiSlice.ts`
- [ ] **`P3` `[API/Mapping]` `recordGameSessionFull` khai báo `gameType` là optional (`apiSlice.ts:365`):** Backend `GameSessionDto` bắt buộc `@IsEnum(GameType)` (không có `@IsOptional()`). Cần đổi thành `gameType: GameType` bắt buộc.

### `frontend/src/types/index.ts`
- [ ] **`P3` `[API/Mapping]` `UpdateSettingsPayload` cho phép gửi field `profile` không whitelist (`types/index.ts:52-58`):** `Omit<UserSettings, 'wordTypes' | 'preferences'>` vẫn giữ `profile`, nếu truyền vào `PATCH /settings` sẽ bị `400` vì `forbidNonWhitelisted`. Cần omit thêm `'profile'`.

---

## 3. Shared Components & Global Styles (`frontend/src/components/`, `*.css`)

### `frontend/src/components/WordImport.tsx`
- [ ] **`P2` `[Logic/Bug]` Import file làm mất custom word types thành `'other'` (`WordImport.tsx:29-31`):** `normalizeWordType(firstType)` ép mọi loại từ không phải hệ thống về `'other'` dù backend cho phép custom word types.
- [ ] **`P2` `[Logic/Bug]` Không báo lỗi khi file sai tên cột (parse ra 0 dòng) & không upload lại được cùng tên file (`WordImport.tsx:101-104, 134-137`):** Cần set `error` khi `preview` rỗng và reset `e.target.value = ''` sau khi đọc file.

### `frontend/src/components/Modal.tsx`, `Dialog.tsx`, `CuteSelect.tsx`, `ErrorBoundary.tsx`, `WordForm.tsx`, `Navbar.tsx`
- [ ] **`P2` `[A11y/UX]` Nhấn `Escape` đóng đồng thời modal chồng nhau hoặc đóng luôn modal cha từ `CuteSelect` (`Modal.tsx:32-49`, `CuteSelect.tsx:58-113`):** `Modal` chưa có modal stack và chưa check `event.defaultPrevented`; focus trap cũng thiếu selector `a[href]`.
- [ ] **`P2` `[A11y/UX]` `Dialog` thiếu accessible name (`Dialog.tsx:43`):** Không truyền `title` / `ariaLabelledBy` cho `<Modal>`, khiến `role="dialog"` không có tên truy cập.
- [ ] **`P2` `[Hardcode/i18n]` `ErrorBoundary.tsx` hardcode toàn bộ văn bản tiếng Anh (`ErrorBoundary.tsx:38-44`):** Cần dùng `i18n.t(...)` với đầy đủ key EN/VI.
- [ ] **`P2` `[A11y/UX]` `WordForm.tsx` thiếu liên kết `htmlFor`/`id`, `CuteSelect` không disable khi submit, thiếu giới hạn độ dài DTO (`WordForm.tsx:82-147`):** Cần gắn `useId()` cho `<label>`/`<input>`, thêm prop `disabled` cho `CuteSelect`, và ràng buộc `maxLength` (word 200, phonetic 100, audioUrl 500, tối đa 20 synonyms/antonyms).
- [ ] **`P3` `[A11y/UX]` `Navbar.tsx` hardcode `aria-label="Go to dashboard"` & dropdown thiếu ARIA menu (`Navbar.tsx:119, 145-176`):** Cần dịch `aria-label` và bổ sung `role="menu"`, `role="menuitem"`, `type="button"`.

---

## 4. Auth Views (`frontend/src/views/auth/`)

- [ ] **`P3` `[Hardcode/i18n]` Nút ẩn/hiện mật khẩu hardcode `aria-label` tiếng Anh & thiếu `htmlFor`/`id` (`Login.tsx:101`, `ForgotPassword.tsx:156,178`, `ProfilePage.tsx:292,308,324`):** Dùng `t('auth.hide_password')` / `t('auth.show_password')` như `Register.tsx` và gắn `htmlFor`/`id` cho toàn bộ form.
- [ ] **`P3` `[Logic/Bug]` Thiếu validate client khớp DTO ở `Register` & `ForgotPassword` (`Register.tsx:30-37,67-73`, `ForgotPassword.tsx:59-70`):** Chưa kiểm tra `fullName.trim().length >= 2` và `resetCode.length === 6` trước khi gửi API.

---

## 5. Dashboard & Decks (`frontend/src/views/dashboard/`, `frontend/src/views/decks/`)

### `frontend/src/views/dashboard/DashboardPage.tsx`
- [ ] **`P2` `[Logic/Bug]` Weekly streak tracker ghép theo chỉ số mảng thay vì khớp ngày `YYYY-MM-DD` (`DashboardPage.tsx:47-64, 130-142`):** Khi múi giờ client (UTC+7) và server (UTC) lệch qua nửa đêm, dấu tick học tập và `isToday` bị lệch 1 ngày. Cần map theo key ngày `YYYY-MM-DD`.

### `frontend/src/views/decks/DeckDetailModal.tsx` & `DecksPage.tsx`
- [ ] **`P2` `[Hardcode/i18n]` Hiển thị raw enum `word.type` và `deck.category` (`DeckDetailModal.tsx:137`, `DecksPage.tsx:121`):** `word.type` và `deck.category` (`IT_TECH`) chưa qua hàm dịch (đã sửa dùng `t('decks.import_success')` khi import).

---

## 6. Library (`frontend/src/views/Library.tsx`)

- [ ] **`P3` `[A11y/UX]` Ô tìm kiếm thiếu `aria-label` & nút reset tiến độ dùng nhầm label `profile.reset_data` (`Library.tsx:338-343, 390`):** Bổ sung `aria-label` và key dịch `library.reset_progress` riêng.

---

## 7. StudyMode & MatchGame (`frontend/src/views/StudyMode.tsx`, `views/games/MatchGame.tsx`)

### `frontend/src/views/StudyMode.tsx`
- [ ] **`P2` `[A11y/UX]` Nút `<button>` lồng trong `role="button"` flashcard bị cướp phím `Enter`/`Space` (`StudyMode.tsx:407-519`):** `.flashcard-container` chưa kiểm tra `event.target === event.currentTarget` nên nhấn `Enter`/`Space` khi focus nút loa hoặc nút đánh giá sẽ lật thẻ thay vì kích hoạt nút.

### `frontend/src/views/games/MatchGame.tsx`
- [ ] **`P2` `[Logic/Bug]` Lệch đồng hồ thắng game, thẻ đã ghép vẫn bấm được & chưa hiển thị `score`/`newPersonalBest` (`MatchGame.tsx:132-161, 273-292, 318-339`):** Timer `setInterval` vẫn chạy thêm 500ms sau `finishGame` làm thời gian trên thẻ thắng lệch với thời gian đã gửi lên bảng xếp hạng; thẻ đã match vẫn truyền `onClick`; response `newPersonalBest` và `score` chưa được render.

---

## 8. Profile & Settings (`frontend/src/views/profile/`, `frontend/src/views/settings/`)

### `frontend/src/views/profile/ProfilePage.tsx`
- [ ] **`P2` `[UI/Overflow]` Avatar dạng URL ảnh bị render thành chữ thô tràn khung (`ProfilePage.tsx:119-121`):** Không kiểm tra `isImageUrl` như `Navbar`/`LeaderboardSection`; đồng thời các nút chọn emoji thiếu `aria-label`/`aria-pressed`.

### `frontend/src/views/settings/LanguageSettingsPage.tsx` & `SettingsPage.tsx`
- [ ] **`P2` `[A11y/UX]` Toggle/input thiếu label truy cập & rớt lưu `monthlyGoalDays` khi rời trang trong 500ms (`SettingsPage.tsx:39-45,138-191`, `LanguageSettingsPage.tsx:146-155`):** Cleanup `clearTimeout` khi unmount hủy bỏ thay đổi hợp lệ chưa kịp gửi; cần flush khi blur/unmount và bổ sung `aria-label`/`htmlFor`.

---

## 9. Stats (`frontend/src/views/stats/`)

- [ ] **`P2` `[CSS/Consistency]` Tách nhỏ `StatsPage.css` (~3,260 dòng) & dọn hơn 25 selector khai báo lặp lại:** Các selector như `.activity-diary`, `.activity-main-grid`, `.goal-card-v2`, `.fun-stat-card`, `.daily-tip-card`, `.multi-segment-bar`, `.type-insight-card-v2` đang lặp nhiều lần. Nên tách theo sub-component hoặc CSS Modules.
- [ ] **`P2` `[CSS/Consistency]` Độ tương phản WCAG kém trên `.streak-stats-card` (`StatsPage.css:64-69`):** Chữ trắng trên nền gradient `#FF8BA7 → #FFC371` (~2.2:1, trượt WCAG AA 4.5:1). Đổi màu chữ sang `#0f172a` / `#1e293b` đồng bộ với `.streak-hero-card` ở `App.css`.
- [ ] **`P2` `[Hardcode/i18n]` Tiêu đề & mô tả thành tựu bị hardcode tiếng Anh từ backend (`AchievementsSection.tsx:80,87`):** Map theo `t(\`stats.achievements.${item.id}.title\`, item.title)` và bổ sung nút Retry khi `isError` (cả ở `LeaderboardSection.tsx:75-79`).
- [ ] **`P2` `[A11y/UX]` Nested button trong month picker, nút mũi tên thiếu `aria-label`, avatar thiếu `onError` (`ActivityDetail.tsx:131-135, 174-235`):** Tách trigger mở popup thành `<button>` ngang hàng với popup thay vì bọc ngoài; thêm `aria-label` cho nút tháng trước/sau và `onError` fallback cho ảnh avatar.
- [ ] **`P2` `[Tooling]` Unit test `StreakCard.spec.tsx` bị hỏng (`StreakCard.spec.tsx:14-23`):** Thiếu prop bắt buộc `onClick`, assert key `'stats.streak_days'` không tồn tại (component dùng `'stats.days'`), và assert đồng bộ `'5'` trong khi `CountUp` khởi đầu từ `0`.
- [ ] **`P3` `[Logic/Bug]` `"Top Strength"` hiển thị ngẫu nhiên khi mọi loại từ đều 0% mastered (`TypesDetail.tsx:54-58`):** Cần thêm tiêu chí phụ `(learning / total)` và `total` khi sort `sortedTypes`.

---

## 10. Dọn dẹp Backend API dư thừa phía Client (tùy chọn)

- [ ] **`P3` `[API/Mapping]` Endpoint chưa dùng ở client:** Backend còn `POST /reviews/game-session` (`MatchGame` đang dùng `POST /games/session`) và `GET /words/:id` chưa được frontend gọi; cân nhắc gỡ bỏ hoặc chuẩn hóa (lưu ý `POST /reviews/game-session` còn gây rác leaderboard — xem `docs/bugs/backend-backlog.md`).

---

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1` còn lại):** Xử lý xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1`.
2. **Đợt 2 (`P2`–`P3`):** Cài Vitest + sửa `StreakCard.spec.tsx`, tách `StatsPage.css`, hoàn thiện A11y (`Modal`/`Dialog`/`ActivityDetail`/`WordForm`), timezone tracker, và dọn `framer-motion`/lockfile/favicon.
