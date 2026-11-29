# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát đợt 2 (sau PR #53 / commit `6b295cc`):** 2026-11-29  
> **Kiểm tra nền tảng:** `npm --prefix frontend run build` (`tsc -b && vite build`) & `npm --prefix frontend run lint` (`eslint .`) đều **PASS**; `en` vs `vi` JSON đạt 538/538 key đồng nhất.

### Tổng quan mức độ ưu tiên
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **3** | Mất session khi `getMe` lỗi mạng/5xx; `401` sai mật khẩu ở `/auth/login` bị bắn "Session Expired"; đổi chế độ học giữa timer 350ms làm treo vĩnh viễn `StudyMode`. |
| **`P1` (High)** | **11** | Dark Mode chữ trắng trên nền trắng; vỡ `getApiErrorMessage` khi DTO trả `string[]`; lỗi shape `wordTypes` của `getTypeLabel`; bulk reset & import deck >100 từ lỗi 400; `StudyMode`/`Library` lệch state khi đổi filter/query; slider giọng nói spam `PATCH /settings`; `ProfilePage` giữ `refreshToken` đã bị thu hồi; xung đột peer dep `typescript@~6.0.2`. |
| **`P2` (Medium)** | **16** | Thiếu Vitest runner; `StatsPage.css` ~3,260 dòng lặp selector; `Modal`/`CuteSelect` Escape chồng nhau; `ActivityDetail`/`StudyMode` nested button; timezone mismatch ở weekly tracker; i18n/a11y/edge cases ở `WordImport`, `DeckDetailModal`, `MatchGame`, `ProfilePage`, `SettingsPage`, `Stats`. |
| **`P3` (Low)** | **9** | Dọn `framer-motion` không dùng, lockfile kép, favicon 520 KB, endpoint backend dư, các kiểm tra client DTO nhỏ và A11y/i18n phụ. |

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
- [ ] **`P0` `[Logic/Bug]` Lỗi mạng / 5xx / 503 ở `getMe` tự động logout và xóa sạch token (`App.tsx:63-71`):** `else if (meError)` gọi `logout()` + `resetApiState()` cho **mọi** loại lỗi (kể cả `FETCH_ERROR` rớt mạng hoặc `503` bảo trì). Cần chỉ xóa session khi gặp `401`/`403` (đã xử lý ở `baseQueryWithReauth`), còn lỗi mạng/5xx thì giữ session và hiển thị banner thử lại.
- [ ] **`P1` `[Logic/Bug]` Maintenance modal không hiển thị khi chưa đăng nhập (`App.tsx:148-167`, `203-221`):** `<Modal isOpen={Boolean(maintenanceNotice)}>` chỉ render ở nhánh đã đăng nhập (`!isAuthenticated` return sớm). Người dùng ở `/login`, `/register`, `/forgot`, `/verify-email` không thấy thông báo bảo trì. Cần đưa `<Modal>` bảo trì ra ngoài nhánh phân tách auth.
- [ ] **`P2` `[Logic/Bug]` Thiếu route `/verify-email` khi đã đăng nhập & thừa lịch sử điều hướng (`App.tsx:130-141`, `180-199`):** Nhấn link verify email khi đang login bị đá về `/dashboard`; effect redirect chưa đăng nhập gọi `navigate('/login')` thiếu `{ replace: true }`.
- [ ] **`P2` `[Logic/Bug]` Race đồng bộ ngôn ngữ & lệch mã vùng (`App.tsx:86-91`, `views/settings/SettingsPage.tsx:59-62`):** `SettingsPage` gọi `i18n.changeLanguage(lng)` trước khi `PATCH /settings` thành công và không rollback khi lỗi; `App.tsx` so sánh `i18n.language !== remoteLang` không chuẩn hóa `en-US`/`vi-VN` (`resolvedLanguage` / `.slice(0, 2)`), dễ làm ngôn ngữ nhảy ngược khi refetch.

---

## 2. Store, Types & Utilities (`frontend/src/store/`, `types/`, `utils/`)

### `frontend/src/store/apiSlice.ts`
- [ ] **`P0` `[API/Mapping]` `baseQueryWithReauth` xử lý nhầm `401` của `/auth/login` thành "Session Expired" (`apiSlice.ts:36-82`):** `POST /auth/login` sai mật khẩu trả `401`, nhưng `baseQueryWithReauth` không loại trừ các route auth (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`). Do chưa có `refreshToken`, nhánh `else` (`L78-82`) gọi `logout()`, `resetApiState()` và bắn sự kiện `system-error` ("Your session has expired..."), đụng độ với alert lỗi của `Login.tsx`.
- [ ] **`P3` `[API/Mapping]` `recordGameSessionFull` khai báo `gameType` là optional (`apiSlice.ts:365`):** Backend `GameSessionDto` bắt buộc `@IsEnum(GameType)` (không có `@IsOptional()`). Cần đổi thành `gameType: GameType` bắt buộc.
- [ ] **`P3` `[API/Mapping]` `GET /auth/me` làm mất `createdAt` trong `auth.user` (`apiSlice.ts:129-140` vs `backend/src/client/auth/jwt.strategy.ts:32-42`):** `JwtStrategy.validate` không trả `createdAt`, nên reload trang xong `updateUser(data.user)` ghi đè mất `createdAt` trong `localStorage.user`.

### `frontend/src/types/index.ts`, `utils/errorUtils.ts`, `utils/wordUtils.ts`
- [ ] **`P1` `[API/Mapping]` `getApiErrorMessage` vỡ khi NestJS `ValidationPipe` trả `message: string[]` (`errorUtils.ts:11-16`):** Trả thẳng `candidate.data?.message` dưới kiểu `string` mà không kiểm tra `Array.isArray(...)`. Caller như `Login.tsx:61` gọi `apiMessage.startsWith('error.')` sẽ văng `TypeError`. Cần join mảng thành chuỗi trước khi trả.
- [ ] **`P1` `[API/Mapping]` `getTypeLabel` không nhận diện được custom word types từ `auth.user.settings` (`wordUtils.ts:22-26`):** `getTypeLabel` chỉ đọc `userSettings.wordTypes.custom`, trong khi DB/`/auth/me`/`/auth/login` trả `user.settings.wordTypes` là mảng phẳng `CustomWordType[]`. Các nơi truyền `user?.settings` (`DashboardPage.tsx:241`, `CategoryInsights.tsx:32`, `TypesDetail.tsx:57,85`) đều không hiển thị được label custom cho tới khi `updateSettings` chạy. Cần hỗ trợ cả 2 shape (mảng phẳng và `{ custom }`).
- [ ] **`P3` `[API/Mapping]` `UpdateSettingsPayload` cho phép gửi field `profile` không whitelist (`types/index.ts:52-58`):** `Omit<UserSettings, 'wordTypes' | 'preferences'>` vẫn giữ `profile`, nếu truyền vào `PATCH /settings` sẽ bị `400` vì `forbidNonWhitelisted`. Cần omit thêm `'profile'`.

---

## 3. Shared Components & Global Styles (`frontend/src/components/`, `*.css`)

### Dark Mode CSS Regression (Cross-App)
- [ ] **`P1` `[CSS/Consistency]` Lỗi chữ trắng trên nền trắng ở chế độ Dark Mode trên hàng loạt màn hình:** `:root[data-theme='dark']` (`index.css:42-59`) đổi `--text` sang `#F7F2FA`, nhưng nhiều component vẫn hardcode `background: white` / `rgba(255,255,255,0.9)` hoặc màu pastel sáng mà dùng `color: var(--text)`:
  - `components/Button.css:78` (`.btn-outline` — ảnh hưởng mọi nút Back/Cancel/Import/Export/Retry/Flip)
  - `components/Navbar.css:13` (`.navbar.scrolled` hóa nền trắng khi cuộn >20px)
  - `components/WordForm.css:37`, `components/WordImport.css:46,98,105,121`
  - `views/Library.css:53,95,229,386,424` (`.library-header`, `.search-bar`, `.icon-btn`, `.empty-state`)
  - `views/StudyMode.css:58,374,414,482,590,733` (`.interactive-study-card`, `.rate-btn`, `.quiz-option-btn`, `.mode-btn`, `.study-complete`)
  - `views/decks/DecksPage.css:63,119,257`, `views/profile/ProfilePage.css:120`, `views/settings/SettingsPage.css:155,177,337`
  - `views/stats/StatsPage.css` (27 chỗ hardcode `white`/`#ffffff`)
  - `views/stats/components/dashboard/AchievementsSection.tsx:74` & `.css:86` (nền pastel `#ffeaa7`/`#55efc4` + `color: var(--text)`)
  - **Fix:** Thay bằng `var(--card-bg)` / `var(--background-soft)` và ép chữ tối (`#1e293b`) cho badge pastel sáng.

### `frontend/src/components/AiExtractModal.tsx`
- [ ] **`P1` `[API/Mapping]` Thiếu validate tối thiểu 20 ký tự theo `AiExtractDto` (`AiExtractModal.tsx:43-66, 182`):** Backend yêu cầu `@MinLength(20)` nhưng UI chỉ kiểm tra `!textInput.trim()` và nuốt lỗi API thành thông báo chung. Cần validate `>= 20` ký tự kèm bộ đếm và hiển thị `getApiErrorMessage`.
- [ ] **`P1` `[Logic/Bug]` Fallback falsy `0` báo sai số từ đã import khi toàn bộ từ bị trùng (`AiExtractModal.tsx:108`):** `res.imported || selected.length` trả về `selected.length` khi backend trả `{ imported: 0 }`. Đổi thành `res.imported ?? 0` và thông báo riêng khi tất cả từ đã có trong thư viện.
- [ ] **`P2` `[Logic/Bug]` Im lặng không báo gì khi trích xuất trả về 0 từ (`AiExtractModal.tsx:55-58`):** Cần báo cho người dùng biết nếu `res.words.length === 0`.
- [ ] **`P3` `[Hardcode/i18n]` Hiển thị raw key loại từ (`AiExtractModal.tsx:236`):** Dùng `getTypeLabel(normalizeWordType(item.type), t)` thay vì hiển thị thẳng `phrasal_verb`/`noun`.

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
- [ ] **`P1` `[API/Mapping]` Import bộ từ >100 từ bị lỗi HTTP 400 (`DeckDetailModal.tsx:51-67`):** Backend `ImportDeckDto` giới hạn `@ArrayMaxSize(100)` cho `words?: string[]`, nhưng UI luôn gửi mảng `words: selectedWords` ngay cả khi `allSelected === true` và không chia chunk 100 khi chọn thủ công >100 từ.
- [ ] **`P2` `[Hardcode/i18n]` Hiển thị message tiếng Anh từ backend đè mất `t('decks.import_success')` & hiển thị raw enum (`DeckDetailModal.tsx:57,137`, `DecksPage.tsx:121`):** `res.message || t(...)` luôn ưu tiên chuỗi tiếng Anh từ server; `word.type` và `deck.category` (`IT_TECH`) chưa qua hàm dịch.
- [ ] **`P2` `[Logic/Bug]` Selection cũ còn đọng lại khi đóng và mở lại cùng 1 Deck (`DeckDetailModal.tsx:20-30, 63`):** Cần reset `selection` khi đóng modal.

---

## 6. Library (`frontend/src/views/Library.tsx`)

- [ ] **`P1` `[API/Mapping]` `handleReset` lỗi HTTP 400 khi chọn >100 từ (`Library.tsx:227-248`):** Khác với `handleDeleteBulk` và `handleImport`, `handleReset` gửi toàn bộ `targets` trong 1 request duy nhất tới `POST /reviews/reset` (backend giới hạn `@ArrayMaxSize(100)`). Cần chia chunk 100.
- [ ] **`P1` `[Logic/Bug]` Lệch đồng bộ giữa filter, pagination (`loadedWords`) và `selectedIds` (`Library.tsx:78-96, 147-170, 256-273`):**
  1. Đổi search/filter không xóa `selectedIds` → bulk delete/reset tác động nhầm lên từ đang bị ẩn.
  2. Đổi filter qua URL (`searchParams` từ `/library?filter=mastered`) không reset `page = 1` → nối trang N của filter mới vào danh sách cũ.
  3. Thêm từ hoặc import khi đang ở `page > 1` chỉ refetch trang > 1, còn từ mới nằm ở `page = 1` nên không hiện ra.
- [ ] **`P3` `[A11y/UX]` Ô tìm kiếm thiếu `aria-label` & nút reset tiến độ dùng nhầm label `profile.reset_data` (`Library.tsx:338-343, 390`):** Bổ sung `aria-label` và key dịch `library.reset_progress` riêng.

---

## 7. StudyMode & MatchGame (`frontend/src/views/StudyMode.tsx`, `views/games/MatchGame.tsx`)

### `frontend/src/views/StudyMode.tsx`
- [ ] **`P0` `[Logic/Bug]` Chuyển chế độ học trong lúc chờ timer 350ms làm treo vĩnh viễn phiên ôn tập (`StudyMode.tsx:116-119, 176-184`):** `handleRate` đặt `isSubmittingRef.current = true` và `setIsSubmitting(true)` rồi dùng `setTimeout(..., 350)` để tăng `currentIndex` và reset lại về `false`. Nếu người dùng nhấn đổi mode (`Flashcard`/`Quiz`/`Writing`/`Listening`) trong 350ms đó, `handleModeChange` gọi `clearPendingTimer()` hủy timeout → `isSubmitting` kẹt `true` mãi mãi, vô hiệu hóa toàn bộ nút chấm điểm.
- [ ] **`P1` `[Logic/Bug]` Đổi query param học tập (`/study?mode=weak` → `/study` hoặc `?wordId=8`) không reset state phiên (`StudyMode.tsx:35-59`):** `currentIndex`, `isFinished`, `results`, `isSubmitting` không được reset khi `sessionKey` đổi, dẫn đến treo `"Loading..."` nếu queue mới ngắn hơn `currentIndex` cũ hoặc vẫn hiện màn hình hoàn thành cũ.
- [ ] **`P2` `[A11y/UX]` Nút `<button>` lồng trong `role="button"` flashcard bị cướp phím `Enter`/`Space` (`StudyMode.tsx:407-519`):** `.flashcard-container` chưa kiểm tra `event.target === event.currentTarget` nên nhấn `Enter`/`Space` khi focus nút loa hoặc nút đánh giá sẽ lật thẻ thay vì kích hoạt nút.

### `frontend/src/views/games/MatchGame.tsx`
- [ ] **`P2` `[Logic/Bug]` Lệch đồng hồ thắng game, thẻ đã ghép vẫn bấm được & chưa hiển thị `score`/`newPersonalBest` (`MatchGame.tsx:132-161, 273-292, 318-339`):** Timer `setInterval` vẫn chạy thêm 500ms sau `finishGame` làm thời gian trên thẻ thắng lệch với thời gian đã gửi lên bảng xếp hạng; thẻ đã match vẫn truyền `onClick`; response `newPersonalBest` và `score` chưa được render.

---

## 8. Profile & Settings (`frontend/src/views/profile/`, `frontend/src/views/settings/`)

### `frontend/src/views/profile/ProfilePage.tsx`
- [ ] **`P1` `[API/Mapping]` Đổi mật khẩu để lại `refreshToken` đã bị thu hồi trong Redux/localStorage (`ProfilePage.tsx:93-101`):** Backend `POST /auth/change-password` xóa toàn bộ `refreshToken` trong DB nhưng frontend vẫn giữ token cũ; khi access token hết hạn sẽ bị văng `401 Session expired` đột ngột. Cần backend cấp cặp token mới cho phiên hiện tại hoặc chủ động đăng xuất sạch với thông báo rõ ràng.
- [ ] **`P2` `[UI/Overflow]` Avatar dạng URL ảnh bị render thành chữ thô tràn khung (`ProfilePage.tsx:119-121`):** Không kiểm tra `isImageUrl` như `Navbar`/`LeaderboardSection`; đồng thời các nút chọn emoji thiếu `aria-label`/`aria-pressed`.

### `frontend/src/views/settings/LanguageSettingsPage.tsx` & `SettingsPage.tsx`
- [ ] **`P1` `[Performance]` Slider tốc độ/cao độ giọng nói bắn `PATCH /settings` liên tục không debounce (`LanguageSettingsPage.tsx:179-210`):** Một lần kéo slider kích hoạt hàng chục request `PATCH /settings` + `GET /settings` + `GET /auth/me` song song, gây giật nút kéo và dễ chạm rate limit 100 req/phút. Cần dùng local draft state + debounce hoặc commit ở `onPointerUp`/`onKeyUp`.
- [ ] **`P2` `[Logic/Bug]` Custom word type toàn khoảng trắng vẫn qua validate (`LanguageSettingsPage.tsx:48-65`):** Thiếu `.trim()` khi kiểm tra `newTypeName` và `newTypeLabel`.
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

## Lộ trình xử lý đề xuất
1. **Đợt 1 (`P0`):** Sửa `App.tsx` (không logout khi `meError` do mạng/5xx), `apiSlice.ts` (loại trừ `/auth/*` khỏi 401 reauth), và `StudyMode.tsx` (chống kẹt `isSubmitting` khi đổi chế độ học).
2. **Đợt 2 (`P1`):** Vá hồi quy Dark Mode CSS; sửa `getApiErrorMessage` (`string[]`), `getTypeLabel` (flat array vs `{ custom }`), chunk 100 cho `Library.handleReset` & `DeckDetailModal`, reset state `StudyMode`/`Library`, debounce slider ở `LanguageSettingsPage`, đồng bộ `refreshToken` sau `changePassword`, và đưa Maintenance modal ra ngoài nhánh auth.
3. **Đợt 3 (`P2`–`P3`):** Cài Vitest + sửa `StreakCard.spec.tsx`, xử lý xung đột peer dep `typescript`, tách `StatsPage.css`, hoàn thiện A11y (`Modal`/`Dialog`/`ActivityDetail`/`WordForm`), timezone tracker, và dọn `framer-motion`/lockfile/favicon.
