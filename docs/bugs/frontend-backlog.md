# LexiNote Frontend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `frontend/` (đối chiếu với client API tại `backend/src/client/` và `backend/src/meta/`).  
> **Ngày rà soát:** 2026-11-28  
> **Mục đích:** Danh sách các vấn đề về **API mapping / handler hardcode**, **bug logic**, **UI/UX không đồng nhất & overflow**, **i18n**, và **hiệu năng (performance / lag)** được sắp xếp **theo đúng cấu trúc thư mục hiện có** để cải thiện dần.

### Quy ước nhãn phân loại
- **Mức độ ưu tiên:** `P0` (Lỗi nghiêm trọng / hỏng luồng chính), `P1` (Ảnh hưởng lớn tới UX / dữ liệu / hiệu năng), `P2` (Không đồng nhất UI / thiếu i18n / bug nhỏ), `P3` (Nợ kỹ thuật / dọn dẹp / tối ưu thêm).
- **Nhóm vấn đề:** `[API/Mapping]` · `[Logic/Bug]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## 0. Tổng quan đối chiếu UI ↔ Backend API (`v1/client`)

| Hạng mục / Chức năng | Trạng thái hiện tại | Chi tiết đối chiếu Backend |
|---|---|---|
| **Practice Weak Words** (`FocusDetail`) | **Hardcode handler** | Click vào từng từ yếu hoặc nút "Luyện tập từ yếu" chỉ `navigate('/study')` (gọi `GET /reviews/due` bình thường). Chưa có API/query param lọc ôn riêng danh sách từ yếu hoặc ôn 1 từ chỉ định. |
| **Audio TTS Settings** (`voiceLang`, `rate`, `pitch`) | **Backend có, UI thiếu** | `PATCH /settings` & `GET /settings` đã hỗ trợ đầy đủ `audio.{autoSpeak, voiceLang, rate, pitch}` và `StudyMode` đã đọc chúng, nhưng `LanguageSettingsPage` chỉ có toggle `autoSpeak`. Ngoài ra `Library`, `MatchGame`, `DeckDetailModal` gọi `speakText(word)` mà bỏ qua settings và bỏ qua `word.audioUrl`. |
| **Dark Theme** (`preferences.darkTheme`) | **Backend có, UI & CSS thiếu** | `SettingsService` và `types/index.ts` có `preferences.darkTheme`, nhưng chưa có toggle ở `SettingsPage` và toàn bộ CSS chưa có dark theme tokens (nhiều nơi hardcode `background: white`). |
| **Ngôn ngữ người dùng** (`language`) | **Gửi lên nhưng không đồng bộ về** | `SettingsPage` gửi `PATCH /settings` với `{ language }`, backend lưu vào DB nhưng `SettingsService.getSettings` không trả `language` về; frontend không sync `i18n.language` theo account khi login ở máy khác. |
| **Word Detail / Metadata** (`phonetic`, `relations`, `audioUrl`) | **Lưu được nhưng chưa hiển thị** | `WordForm` cho nhập `phonetic`, `audioUrl`, `synonyms`, `antonyms` (backend lưu đầy đủ & có `GET /words/:id`), nhưng thẻ từ trong `Library.tsx` không hiển thị các trường này; `GET /words/:id` chưa được dùng. |
| **Bulk Import / Bulk Delete > 100 từ** | **Vượt giới hạn DTO** | Backend `BulkImportWordsDto` & `BulkDeleteWordsDto` giới hạn `@ArrayMaxSize(100)`, nhưng `WordImport` và `Library` không chia batch (chunking) và không cảnh báo trước → gửi >100 mục sẽ báo lỗi `400`. |
| **Export All / Match Game pool** | **Bị cắt cứng ở 100 từ** | `apiSlice.ts` ép `limit: 'all'` thành `limit: 100`. `Library.exportToExcel` và `MatchGame` chỉ lấy tối đa 100 từ đầu tiên dù backend `WordQueryDto` cho phép tới `200`/trang và hỗ trợ phân trang. |
| **User Profile mở rộng** (`bio`, `phone`, `location`, `timezone`) | **Sửa được nhưng không hiển thị** | `ProfilePage` gửi được lên `PATCH /auth/profile`, nhưng chế độ xem (không edit) không hiển thị bất kỳ trường nào ngoài `fullName` và `email`. |
| **Endpoint không dùng** | **Dư thừa** | Backend có `POST /reviews/game-session` và `GET /words/:id` nhưng frontend không gọi (`MatchGame` dùng `POST /games/session`). |

---

## 1. Cấu trúc gốc `frontend/`

### `frontend/package.json`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` (line 36) xung đột với `typescript-eslint@^8.56.1` (`peer typescript@">=4.8.4 <6.0.0"`), khiến `npm install` lỗi `ERESOLVE` nếu không thêm `--legacy-peer-deps`.
- [ ] **`P2` `[Tooling]` Sai phiên bản `@types/react-router-dom`:** Đang cài `@types/react-router-dom@^5.3.3` (line 30) trong khi dùng `react-router-dom@^7.14.0` (v7 đã có sẵn type nội bộ). Cần gỡ `@types/react-router-dom`.
- [ ] **`P2` `[Tooling]` Thiếu test runner & script test:** Repo có 8 file `*.spec.ts(x)` và `src/test/setup.ts` dùng `vitest` + `@testing-library/jest-dom`, nhưng `package.json` không có `vitest`, `@testing-library/*` và không có script `"test"`.

### `frontend/vite.config.ts`
- [ ] **`P2` `[Performance]` Không có chunk splitting (`manualChunks`):** Toàn bộ app, `framer-motion`, `xlsx`, `lucide-react`, `i18next` được gom vào bundle chính. Nên tách vendor chunks và kết hợp `React.lazy`.

### `frontend/src/assets/` & `frontend/public/`
- [ ] **`P3` `[Tooling]` File mẫu Vite không sử dụng:** `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, và `public/icons.svg` không được tham chiếu ở đâu trong toàn bộ repo. Nên dọn dẹp để gọn repo.

---

## 2. `frontend/src/` (Core, Styles, Routing, i18n)

### `frontend/src/App.tsx`
- [ ] **`P1` `[Performance]` Import tĩnh (eager) toàn bộ các trang & modal nặng (kể cả `xlsx`):** Lines 7–21 import trực tiếp `Library`, `StudyMode`, `StatsPage`, `MatchGame`, `DecksPage`, `WordImport` (kéo theo thư viện `xlsx` ngay từ lần tải trang đầu tiên, kể cả khi người dùng chỉ ở màn `/login`). Nên dùng `React.lazy` + `Suspense` theo route/modal.
- [ ] **`P1` `[Logic/Bug]` Thiếu React `ErrorBoundary`:** Khi bất kỳ view nào throw runtime error (ví dụ lỗi RegExp ở `StudyMode.tsx:434`), toàn bộ ứng dụng bị trắng trang không có màn hình fallback.
- [ ] **`P1` `[Performance]` `updateUser` bị dispatch 2 lần mỗi khi gọi `getMe`:** Dispatched một lần trong `apiSlice.ts:122` (`onQueryStarted`) và lặp lại ở `App.tsx:65` (`useEffect`).
- [ ] **`P2` `[Hardcode/i18n]` Chuỗi tiếng Việt & tiếng Anh hardcode trên Dashboard và Modal bảo trì:**
  - Lines 291–300: `"AI Extract"`, `"Trích xuất từ vựng AI"`, `"Bộ Từ Vựng"`, `"IELTS, TOEIC, IT Tech"`.
  - Lines 88, 416–428: `"Hệ thống đang được bảo trì định kỳ."`, `"🚧 Đang Bảo Trì Hệ Thống"`, `"Đóng"`, `"Thử lại 🔄"`.
- [ ] **`P2` `[Performance]` Tạo mới nhiều đối tượng `Date` trong vòng lặp render:** Lines 238–267 tính toán `new Date()`, `monday`, `currentDay` bên trong `Array.from({ length: 7 }).map(...)` mỗi lần `App` re-render. Nên tách thành component/memo riêng cho Dashboard.
- [ ] **`P2` `[Logic/Bug]` `App.tsx` gọi `useGetDashboardStatsQuery()` ở cấp cao nhất mọi lúc:** Ngay cả khi user đang ở `/study`, `/library`, `/stats`, `/settings`, `App` vẫn giữ subscription và refetch dashboard stats mỗi khi tag `Words`/`Reviews` bị invalidate. Nên tách Dashboard thành `views/dashboard/DashboardPage.tsx` riêng.

### `frontend/src/App.css` & `frontend/src/index.css`
- [ ] **`P1` `[CSS/Consistency]` Xung đột tên `@keyframes` toàn cục giữa nhiều file CSS:**
  - `@keyframes bounce` bị định nghĩa đè 3 lần với nội dung khác nhau tại `App.css:504`, `Dialog.css:16`, `ScrollToTop.css:45`.
  - `@keyframes float` trùng tại `App.css:446` và `StatsPage.css:2147`.
  - `@keyframes slideUp` trùng tại `SettingsPage.css:432` và `StatsPage.css:686`.
- [ ] **`P2` `[CSS/Consistency]` Hardcode `background: white` ở global input/select:** `index.css:96, 114, 120` dùng `white` thay vì `var(--card-bg)`, cản trở mở rộng Dark Theme.
- [ ] **`P2` `[UI/Overflow]` `body { overflow-x: hidden; }` (`index.css:45`):** Có thể làm hỏng `position: sticky` trên một số trình duyệt (nên dùng `overflow-x: clip` giống `.app-container`).
- [ ] **`P2` `[UI/Overflow]` Thẻ từ gần đây trên Dashboard (`App.css:349`):** `.word-list` dùng `minmax(300px, 1fr)` → trên màn hình `320px` với padding `16px * 2`, container còn `288px < 300px` gây tràn ngang nhẹ. Nên dùng `minmax(min(100%, 300px), 1fr)`.

---

## 3. `frontend/src/store/`

### `frontend/src/store/apiSlice.ts`
- [ ] **`P0` `[Logic/Bug]` Race condition khi refresh token (thiếu mutex/lock):** Lines 38–60 trong `baseQueryWithReauth`: nếu nhiều API cùng trả `401` đồng thời (ví dụ `/auth/me`, `/dashboard`, `/settings` khi mở tab sau khi token hết hạn), mỗi request sẽ tự gọi `POST /auth/refresh` song song. Với cơ chế refresh token rotation ở backend, request thứ 2 sẽ thất bại và ép `logout()`.
- [ ] **`P1` `[API/Mapping]` `limit: 'all'` bị cắt cứng thành `100`:** Lines 203–205 ép `queryParams.limit = 100`. Người dùng có >100 từ sẽ bị mất từ khi Export Excel (`Library.tsx:140`).
- [ ] **`P1` `[Performance]` Tag invalidation chưa chuẩn:**
  - `getCuratedDecks` (line 262) dùng `providesTags: ['Words']` → mỗi lần thêm/sửa/xóa 1 từ cá nhân hoặc làm 1 thẻ flashcard lại refetch danh sách Curated Decks không cần thiết (nên tách tag `'Decks'`).
  - `getUserAchievements` (line 339) chỉ `providesTags: ['User']`, trong khi `createWord` và `updateSRS` chỉ invalidate `['Words', 'Reviews']` → thành tựu không tự cập nhật ngay sau khi học xong hoặc thêm từ mới cho đến khi reload.
- [ ] **`P2` `[Hardcode/i18n]` Thông báo lỗi hệ thống hardcode tiếng Việt:** Lines 63, 68, 76, 88 (`'Phiên đăng nhập hết hạn...'`, `'Hệ thống đang trong thời gian bảo trì...'`, `'Máy chủ phản hồi lỗi...'`) không đi qua `i18n.t(...)`.

### `frontend/src/store/authSlice.ts`
- [ ] **`P1` `[Logic/Bug]` `JSON.parse(localStorage.getItem('user')!)` không có `try/catch`:** Line 25 — nếu dữ liệu `user` trong `localStorage` bị lỗi định dạng, toàn bộ app crash ngay lúc khởi động.
- [ ] **`P1` `[Logic/Bug]` `logout` không reset cache của RTK Query:** Lines 60–70 chỉ xóa `localStorage` và `auth` state mà không gọi `apiSlice.util.resetApiState()`. Khi đăng xuất tài khoản A và đăng nhập tài khoản B trên cùng tab, dữ liệu cache cũ (từ vựng, thống kê, settings) của A có thể hiển thị nhầm.

---

## 4. `frontend/src/context/` & `frontend/src/hooks/`

### `frontend/src/context/DialogContext.tsx`
- [ ] **`P0` `[Logic/Bug]` + `[Performance]` Hàm context và `value` không được memoize (`useCallback` / `useMemo`):**
  - Lines 13–34 tạo mới `showAlert`, `closeDialog`, `showConfirm` và object `value` ở mỗi lần render.
  - **Hậu quả trực tiếp (Bug):** Ở `WelcomePage.tsx:23-25` có `useEffect(() => { closeDialog(); }, [closeDialog])`. Khi `handleFinish` lỗi và gọi `showAlert(...)`, `DialogProvider` re-render → `closeDialog` đổi reference → `WelcomePage` tự chạy lại `useEffect` và **đóng ngay hộp thoại lỗi trước khi user kịp đọc**.
  - **Hậu quả hiệu năng:** Mỗi lần mở/đóng dialog, toàn bộ component dùng `useCuteDialog()` (kể cả `App.tsx`) bị re-render và đăng ký lại event listener `window.addEventListener('system-error', ...)`.

### `frontend/src/hooks/useSound.ts`
- [ ] **`P1` `[Performance]` Khởi tạo `new Audio(externalUrl)` mỗi lần phát âm thanh:** Lines 14–45 hotlink 6 file `.mp3` từ `assets.mixkit.co` và tạo `new Audio(url)` mới trên mỗi lần click/lật thẻ/trả lời (không cache, không preload → gây delay/giật lag âm thanh, phụ thuộc CDN ngoài và hỏng khi mất mạng). Nên host local trong `public/sfx/` và cache/preload `HTMLAudioElement` hoặc Web Audio API.
- [ ] **`P2` `[Performance]` `playSound` không bọc `useCallback`:** Gây tạo lại dependency mỗi render ở các component như `StudyMode.tsx:130`.

---

## 5. `frontend/src/utils/` & `frontend/src/types/`

### `frontend/src/utils/speech.ts`
- [ ] **`P2` `[API/Mapping]` Chưa hỗ trợ phát `word.audioUrl`:** Hiện tại toàn bộ app chỉ dùng Web Speech API (`speechSynthesis`), bỏ qua trường `audioUrl` mà người dùng đã nhập trong `WordForm` hoặc import từ file/deck. Nên ưu tiên phát `audioUrl` (fallback về TTS nếu không có hoặc lỗi).

### `frontend/src/types/index.ts`
- [ ] **`P3` `[CSS/Consistency]` Trùng lặp cấu trúc `UserSettings` (phẳng vs lồng nhau):** Lines 26–50 khai báo song song cả `preferences.{soundEnabled, flashcardFront, hasSeenGuide}` lẫn top-level `soundEnabled`, `flashcardFront`, `hasSeenGuide`. Nên chuẩn hóa về một shape duy nhất khớp với `SettingsService.getSettings`.

---

## 6. `frontend/src/locales/`

### `frontend/src/locales/en/*.json` & `frontend/src/locales/vi/*.json`
- [ ] **`P1` `[Hardcode/i18n]` Thiếu 9 key dịch trong `vi/profile.json` so với `en/profile.json`:**
  - Các key bị thiếu: `display_name_required`, `email`, `email_readonly`, `phone`, `location`, `timezone`, `bio`, `auto_speak`, `auto_speak_desc`.
  - Khi dùng tiếng Việt, `ProfilePage` và `LanguageSettingsPage` bị rơi về chữ tiếng Anh.
- [ ] **`P1` `[Hardcode/i18n]` Thiếu 15 key được gọi trong code ở cả `en/` lẫn `vi/`:**
  - `common.retry`, `dashboard.stats_load_error`, `library.load_error`, `study.load_error`, `stats.load_error`
  - `words.phonetic`, `words.audio_url`, `words.synonyms`, `words.antonyms`
  - `auth.password_too_short`, `auth.passwords_do_not_match`, `auth.invalid_reset_code` *(hiển thị raw key khi lỗi)*
  - `welcome.error_title`, `welcome.error_desc`, `welcome.slide` *(hiển thị raw key `"slide 1"` trên `aria-label`)*
- [ ] **`P2` `[Hardcode/i18n]` Nhiều màn hình chưa có namespace/key dịch:** `DecksPage`, `DeckDetailModal`, `AiExtractModal`, `AchievementsSection`, và 4 chế độ học mới trong `StudyMode` đang hardcode gần như toàn bộ chuỗi hiển thị.

---

## 7. `frontend/src/components/`

### `frontend/src/components/AiExtractModal.tsx` & `AiExtractModal.css`
- [ ] **`P1` `[Hardcode/i18n]` Trộn ngôn ngữ & không dùng i18n:** Tiêu đề modal hardcode tiếng Anh (`"✨ AI Smart Word Extraction"`, line 100) còn toàn bộ nội dung, nút bấm, thông báo alert đều hardcode tiếng Việt.
- [ ] **`P1` `[UI/Overflow]` Dropdown `<select>` bị mũi tên đè chữ & layout tràn trên mobile:**
  - `AiExtractModal.css:95` đặt `padding: 6px 12px` ghi đè `padding-right: 40px` từ `index.css:112`, làm icon mũi tên SVG toàn cục của `<select>` đè lên text `"10 từ"`. Đồng thời dùng native `<select>` thay vì `CuteSelect` (không đồng nhất).
  - `AiExtractModal.css:76` (`.ai-extract-controls-bar`) và line 191 (`.ai-extract-word-row1`) thiếu `flex-wrap: wrap` → nút bấm và từ dài bị tràn ngang trên màn hình nhỏ (`<400px`).
- [ ] **`P2` `[Logic/Bug]` Lỗi khi AI trả từ trùng hoặc đóng mở lại modal:**
  - Line 182 dùng `key={idx}` nhưng map trạng thái chọn theo `selectedWordsMap[item.word]`; không chuẩn hóa `w.type` qua `normalizeWordType` trước khi import.
  - Đóng modal không reset state (`textInput`, `extractedWords`), mở lại vẫn hiện kết quả cũ.
- [ ] **`P2` `[A11y/UX]` Lồng phần tử tương tác:** Lines 181–201 đặt `<input type="checkbox">` bên trong `<div role="checkbox" tabIndex={0}>`. Nút `Select All` (line 172) thiếu `type="button"`.

### `frontend/src/components/Button.tsx` & `Button.css`
- [ ] **`P1` `[UI/Overflow]` Class `.btn-spinner` không hề có CSS:** `Button.tsx:30` render `<span className="btn-spinner" />` khi `isLoading={true}`, nhưng không có định nghĩa `.btn-spinner` ở bất kỳ file CSS nào → spinner hoàn toàn tàng hình.
- [ ] **`P2` `[CSS/Consistency]` Thiếu trạng thái `:disabled` & animation vẫn chạy khi disabled:**
  - `Button.tsx:23-24`: `whileHover` và `whileTap` vẫn kích hoạt khi `disabled={true}` (khiến các nơi như `ForgotPassword.tsx:196` phải hack inline `pointerEvents: 'none'`).
  - `Button.css` thiếu style `.btn:disabled` (`opacity`, `cursor: not-allowed`).
  - `Button.css:43` có `.btn-purple` nhưng `ButtonProps['variant']` không khai báo `'purple'`.
- [ ] **`P3` `[Performance]` Bọc `framer-motion` cho mọi nút bấm:** Dùng `<motion.button>` cho tất cả button đơn giản dù CSS `transition`/`transform` đã đủ, làm tăng overhead render trên trang có nhiều nút (như `Library`, `Stats`).

### `frontend/src/components/Card.tsx` & `Card.css`
- [ ] **`P1` `[UI/Overflow]` `.cute-card { overflow: hidden; }` (`Card.css:8`) cắt xén dropdown bên trong Card:** Bất kỳ `CuteSelect` nào nằm trong `Card` (như `SettingsPage`, `LanguageSettingsPage`) hoặc tooltip trong `StatsPage` dễ bị cắt mất phần dropdown tràn ra ngoài card.
- [ ] **`P2` `[CSS/Consistency]` `.cute-card::after` (`Card.css:11-20`) vẽ chấm tròn xám góc trên phải:** Dễ đè lên nút đóng (`Modal.tsx:65` tái sử dụng class `cute-card`) hoặc badge góc phải.
- [ ] **`P3` `[Performance]` Dùng `framer-motion` `<motion.div>` cho mọi Card:** Trên `Library` (20–100 thẻ) và `MatchGame` (12 thẻ), mỗi thẻ đều chạy JS spring/mount animation riêng.

### `frontend/src/components/Confetti.tsx`
- [ ] **`P2` `[CSS/Consistency]` Inject thẻ `<style>` inline trong JSX (lines 41–46)** mỗi khi render và dùng `zIndex: 999` (thấp hơn `Navbar` `2000` và `mobile-bottom-nav` `1000`). Nên chuyển keyframes sang file CSS riêng và tăng `z-index`.

### `frontend/src/components/CountUp.tsx`
- [ ] **`P1` `[Performance]` Rò rỉ `requestAnimationFrame` (không cleanup):** Lines 28 & 34 gọi `window.requestAnimationFrame(step)` nhưng không lưu `rafId` và không gọi `cancelAnimationFrame` trong cleanup của `useEffect`. Khi chuyển trang nhanh hoặc prop `end` đổi liên tục, nhiều vòng lặp RAF chạy chồng nhau và `setCount` trên component đã unmount.

### `frontend/src/components/CuteSelect.tsx` & `CuteSelect.css`
- [ ] **`P0` `[UI/Overflow]` Lỗi font/encoding (mojibake) trên icon tick đã chọn:** Line 84 viết cứng `<span className="check">âœ¨</span>` (bị hỏng UTF-8 từ emoji `✨`).
- [ ] **`P1` `[UI/Overflow]` Dropdown có thể tràn khỏi viewport trên mobile:** `CuteSelect.css:57` đặt `width: max-content` mà không có `max-width: calc(100vw - 32px)`.
- [ ] **`P2` `[A11y/UX]` Hỗ trợ bàn phím chưa hoàn thiện:** Lines 34–48 chỉ mở menu khi nhấn `ArrowDown`/`ArrowUp` chứ không di chuyển focus giữa các option; nhấn `Escape` khi đang focus vào option không đóng dropdown. Fallback `'Select an option'` (line 24) hardcode tiếng Anh.

### `frontend/src/components/Dialog.tsx` & `Dialog.css`
- [ ] **`P2` `[A11y/UX]` Truyền `title=""` vào `Modal` (line 43):** Tạo ra thẻ `<h2 id={titleId}></h2>` rỗng làm hỏng `aria-labelledby` của dialog.
- [ ] **`P2` `[Logic/Bug]` Dead ternary & thứ tự `onConfirm`/`onClose`:**
  - Line 56: `variant={type === 'error' ? 'primary' : 'primary'}` (hai nhánh giống hệt nhau).
  - Lines 58–59: gọi `onConfirm()` rồi gọi `onClose()` ngay sau đó — nếu `onConfirm` đồng bộ mở một alert khác, `onClose()` sẽ đóng nhầm alert mới.
- [ ] **`P2` `[CSS/Consistency]` Trùng `@keyframes bounce` (`Dialog.css:16`)** với `App.css` và `ScrollToTop.css`.

### `frontend/src/components/Modal.tsx` & `Modal.css`
- [ ] **`P2` `[UI/Overflow]` Xung đột `z-index` với `Navbar`:** `Modal.css:12` dùng `z-index: 2000`, bằng đúng `Navbar.css:7` (`z-index: 2000`). Nên nâng Modal/Dialog overlay lên `3000+` để chắc chắn luôn nằm trên navbar/dropdown.
- [ ] **`P3` `[Hardcode/i18n]`** `aria-label="Close dialog"` (line 68) hardcode tiếng Anh.

### `frontend/src/components/Navbar.tsx` & `Navbar.css`
- [ ] **`P1` `[Performance]` Định nghĩa component `NavLinks` bên trong thân `Navbar` (lines 59–78):** Mỗi lần `Navbar` re-render (cuộn trang đổi `isScrolled`, mở/đóng dropdown), React unmount & remount toàn bộ các `NavLink` bên trong, làm giật animation gạch chân `.nav-link.active::after`.
- [ ] **`P1` `[Hardcode/i18n]` Hardcode tiếng Việt trên menu:** Line 71 viết cứng `<span>Bộ từ vựng</span>` thay vì `t('nav.decks')`.
- [ ] **`P2` `[Logic/Bug]` Đăng xuất ở Navbar không reset RTK Query cache** (line 52) và không hỗ trợ đóng dropdown bằng phím `Escape`.
- [ ] **`P2` `[CSS/Consistency]` Avatar URL không tương thích & scroll listener:**
  - `Navbar.css:221-226` có style `.user-avatar img`, nhưng `Navbar.tsx:106` luôn render text `{user?.avatar || '🐰'}` (nếu avatar là URL ảnh sẽ hiển thị chuỗi URL thô).
  - Line 27: `window.addEventListener('scroll', handleScroll)` thiếu `{ passive: true }`.

### `frontend/src/components/ScrollToTop.tsx` & `ScrollToTop.css`
- [ ] **`P2` `[Performance]` Animation `bounce` chạy vô hạn ngay cả khi nút đang ẩn:** `ScrollToTop.css:31` chạy `animation: bounce 2s infinite` liên tục dù `.scroll-to-top` đang `visibility: hidden` (và dùng `@keyframes bounce` xung đột toàn cục). Chỉ nên kích hoạt animation khi có class `.visible`.
- [ ] **`P3` `[A11y/UX]`** Dùng `window.pageYOffset` đã deprecated (line 10), thiếu `{ passive: true }` cho scroll listener, nút thiếu `type="button"` và `title="Scroll to top"` hardcode tiếng Anh.

### `frontend/src/components/Skeleton.css`
- [ ] **`P2` `[Performance]` & `[CSS/Consistency]`:**
  - Line 2 tham chiếu `var(--surface, #ffffff)` — biến `--surface` không tồn tại trong `:root` (`index.css` dùng `--card-bg`).
  - Line 23 animate thuộc tính `left` (`-100%` → `200%`) gây repaint/layout mỗi frame thay vì dùng `transform: translateX(...)` trên GPU.

### `frontend/src/components/WordForm.tsx` & `WordForm.css`
- [ ] **`P1` `[Logic/Bug]` Không chặn double-submit khi đang lưu từ:** `WordForm` không nhận prop `isLoading` / không khóa nút Submit trong khi mutation `createWord`/`updateWord` đang chạy → bấm nhanh 2 lần có thể tạo từ trùng.
- [ ] **`P2` `[Hardcode/i18n]` Hardcode nhiều placeholder & thông báo lỗi:** Lines 52, 75, 88, 117, 121, 129 (`'Word and Vietnamese meaning are required.'`, `"Enter word..."`, `"Nghĩa tiếng Việt..."`, `"comma separated"`, `"How is it used?"`).
- [ ] **`P2` `[Performance]` Gọi `useGetSettingsQuery()` thừa bên trong form:** Line 17 gọi query settings mỗi lần mở form dù settings có thể lấy chung từ store/parent.

### `frontend/src/components/WordImport.tsx` & `WordImport.css`
- [ ] **`P1` `[Performance]` Import tĩnh `xlsx` (~400KB+) & parse đồng bộ theo từng phím gõ:**
  - Line 5: `import * as XLSX from 'xlsx'` kéo thư viện lớn vào bundle chính. Nên dùng dynamic `await import('xlsx')` chỉ khi người dùng thực sự upload file `.xls/.xlsx`.
  - Lines 148–151: `parsePastedText(pasteText)` chạy đồng bộ trong `useMemo` ở mỗi lần gõ phím (không debounce) → dán vài trăm/nghìn dòng sẽ gây đơ input.
- [ ] **`P1` `[API/Mapping]` Không kiểm tra/chia batch giới hạn 100 từ của backend:** `BulkImportWordsDto` giới hạn tối đa 100 từ/request (`@ArrayMaxSize(100)`), nhưng `WordImport` gửi toàn bộ `preview` trong 1 lần gọi → lỗi `400` nếu file có >100 dòng.
- [ ] **`P2` `[Logic/Bug]` Chuyển tab làm mất preview nhưng vẫn giữ tên file:** Lines 159 & 166 gọi `setFilePreview([])` nhưng quên `setFile(null)`, khiến tab Upload vẫn hiện tên file cũ nhưng nút Import bị disable.
- [ ] **`P2` `[Hardcode/i18n]` & Deprecation:** Lines 94, 121, 137, 189 hardcode tiếng Anh; line 142 dùng `FileReader.readAsBinaryString` đã deprecated (nên đổi sang `readAsArrayBuffer`).

---

## 8. `frontend/src/views/`

### `frontend/src/views/Library.tsx` & `Library.css`
- [ ] **`P1` `[Performance]` Tìm kiếm gọi API trên từng phím gõ (thiếu debounce) & gọi thừa khi đổi filter:**
  - Line 55: `useGetWordsQuery({ page, limit, search, ... })` bắn request ngay mỗi lần `onChange` ở ô search.
  - Lines 217–219: `setPage(1)` chạy trong `useEffect` *sau khi* query đã kịp bắn với `page` cũ (khi đang ở trang 2+). Nên reset `setPage(1)` ngay trong handler đổi search/filter.
- [ ] **`P1` `[Logic/Bug]` Mất đồng bộ dữ liệu phân trang (`loadedWords`) khi sửa/xóa từ ở trang > 1:**
  - Lines 197–215 giữ mảng `loadedWords` cục bộ. Nếu user bấm "Load More" sang trang 2 rồi sửa 1 từ ở trang 1, RTK Query chỉ refetch trang 2, khiến dữ liệu từ ở trang 1 trong `loadedWords` vẫn là bản cũ cho tới khi reload.
- [ ] **`P1` `[API/Mapping]` Export Excel bị cắt ở 100 từ & thiếu metadata; Bulk Delete > 100 từ bị lỗi `400`:**
  - Line 140 gọi `limit: 'all'` nhưng `apiSlice` cắt xuống `100`; file Excel xuất ra thiếu `Phonetic`, `AudioUrl`, `Synonyms`, `Antonyms`.
  - Line 93 gửi toàn bộ `selectedIds` không chia batch 100 mục.
  - Line 11 import tĩnh `xlsx`.
- [ ] **`P1` `[UI/Overflow]` Nút Xóa hàng loạt (Bulk Delete) dùng sai màu & class CSS không tồn tại:**
  - Line 347: `style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}` — `--accent` là màu **xanh bạc hà nhạt `#A8E6CF`**, vừa sai ngữ nghĩa nút xóa nguy hiểm vừa vi phạm độ tương phản trên nền trắng.
  - Line 395: Dùng class Tailwind không tồn tại (`text-primary hover:scale-110`).
- [ ] **`P2` `[API/Mapping]` Thẻ từ chưa hiển thị metadata & phát âm bỏ qua settings:**
  - Thẻ từ (lines 410–430) không hiển thị `phonetic`, `synonyms`/`antonyms` dù người dùng đã nhập.
  - Line 395 gọi `speakText(word.word)` không truyền `voiceLang`/`rate`/`pitch` từ `settingsData?.audio` và bỏ qua `word.audioUrl`.
- [ ] **`P2` `[Hardcode/i18n]` & `[Logic/Bug]`:**
  - Lines 80, 98, 111, 166, 185 hiển thị `showAlert(t('common.error'), t('common.error'), 'error')` (trùng tiêu đề và nội dung, không hiển thị message lỗi từ API).
  - Lines 395–405 hardcode `title` tiếng Anh (`"Listen to pronunciation"`, `"Edit this word"`, `"Reset this word"`), nút Delete thiếu `title`.
  - Line 240–245 tự viết lại `getTypeLabel` không chuẩn hóa chữ hoa/thường thay vì dùng `utils/wordUtils.ts`.

### `frontend/src/views/StudyMode.tsx` & `StudyMode.css`
- [ ] **`P0` `[Logic/Bug]` Bỏ sót 50% số từ khi ôn tập & treo màn hình `"Loading..."`:**
  - Line 29 subscribe trực tiếp `useGetDueReviewsQuery()`.
  - Khi `handleRate` gọi `updateSRS` (line 118), RTK Query invalidate `'Reviews'` và tự động refetch `/reviews/due` → xóa từ vừa ôn khỏi mảng `dueReviews` (mảng bị dịch trái 1 phần tử).
  - Sau đó line 122 lại tăng `setCurrentIndex(prev => prev + 1)` → **nhảy cóc qua từ kế tiếp**, và giữa buổi học `currentIndex` vượt quá `dueReviews.length` khiến `word === null` và kẹt ở màn hình `Loading...` (line 215).
  - **Cách sửa:** Snapshot danh sách `sessionQueue` vào state cục bộ khi bắt đầu phiên học thay vì index trực tiếp trên mảng query live.
- [ ] **`P0` `[Logic/Bug]` Crash trắng trang (RegExp SyntaxError) ở chế độ Gõ từ (Writing):**
  - Line 434: `word.example.replace(new RegExp(word.word, 'gi'), '_____')` không escape ký tự đặc biệt RegExp (`(`, `)`, `[`, `+`, `?`, `*`). Nếu từ có dạng `"give up (on)"` hoặc `"C++"`, app crash ngay lập tức.
- [ ] **`P1` `[Logic/Bug]` Không khóa double-submit & không cleanup `setTimeout`:**
  - `handleRate` không có cờ `isSubmitting` → bấm nhanh nhiều lần gửi trùng request `updateSRS` và ghi đúp vào `results`.
  - Các `setTimeout` tại lines 122, 140, 143, 157, 161 không được `clearTimeout` khi đổi `studyMode` hoặc thoát trang → tự động chuyển thẻ/gọi API ở mode mới.
  - Ở Quiz/Listening/Writing, `playSound` bị phát **2 lần** cho 1 câu trả lời (1 lần khi chọn/submit, 1 lần nữa bên trong `handleRate`).
- [ ] **`P1` `[UI/Overflow]` Tràn nội dung mặt sau Flashcard & vỡ thanh chọn chế độ trên mobile:**
  - `StudyMode.css:142, 169`: `.flashcard-container` cố định `height: 420px` + `.flashcard-face { overflow: hidden; }` → từ có nghĩa hoặc ví dụ dài sẽ **cắt mất 3 nút đánh giá Hard/Medium/Easy**, không cuộn được.
  - `StudyMode.css:42-45` đặt `@media (max-width: 500px)` **trước** block `.study-mode-selector` & `.mode-btn` (lines 94–122) nên rule mobile bị desktop ghi đè hoàn toàn; 4 tab tiếng Việt `white-space: nowrap` không có `overflow-x: auto` / `flex-wrap` gây tràn ngang trên mobile `<420px`.
  - `StudyMode.css:13, 31-33`: `.study-container { overflow-x: auto }` + `.progress-bar { min-width: max-content }` dễ tạo thanh cuộn ngang thừa.
- [ ] **`P1` `[Hardcode/i18n]` Toàn bộ 4 chế độ học mới hardcode tiếng Việt:** Lines 90–96 (`fallbackFillers`), 239, 255–273, 376, 388, 423, 430, 444, 461–468, 478–489 không dùng `t(...)`.
- [ ] **`P2` `[CSS/Consistency]` Màu hover Hard/Medium bị đảo ngược & class Tailwind thừa:**
  - `StudyMode.css:377-378`: `.rate-btn.hard:hover` là màu vàng `#ffeaa7` còn `.medium:hover` là đỏ cam `#fab1a0`, ngược với `StudyMode.tsx:105-106`.
  - Lines 241 & 483 dùng class không tồn tại: `text-primary`, `text-muted`, `animate-pulse`.
  - Lines 305 & 385 hiển thị raw `{word.type}` thay vì `getTypeLabel`.
- [ ] **`P2` `[A11y/UX]` Auto-speak làm lộ đáp án & thiếu hỗ trợ bàn phím:**
  - Line 61: `autoSpeak` tự đọc từ tiếng Anh ngay cả khi đang ở chế độ **Writing** (đang yêu cầu gõ từ từ nghĩa Việt) hoặc **Flashcard mặt trước là tiếng Việt** (`flashcardFront === 'vi'`).
  - Thẻ Flashcard (line 280) chỉ click được chuột (thiếu `role="button"`, `tabIndex`, `onKeyDown` Space/Enter) và chỉ lật 1 chiều khi click thẻ.

### `frontend/src/views/auth/`
- [ ] **`P1` `[Logic/Bug]` `VerifyEmail.tsx` — Màn hình xác thực thành công bị chết (dead code) & lỗi khi thiếu `?email=`:**
  - Lines 52–53 gọi `dispatch(setCredentials(result))` rồi `setIsVerified(true)`. Ngay khi `isAuthenticated` thành `true`, `App.tsx` chuyển sang nhánh `<Routes>` đã đăng nhập (không có route `/verify-email`) và redirect ngay về `/dashboard` → khối JSX `if (isVerified)` (lines 71–88) không bao giờ hiển thị.
  - Line 26: Nếu người dùng mở trực tiếp `/verify-email` không kèm query `?email=...`, state `email` là chuỗi rỗng và không có ô nhập email để sửa.
  - Lines 46 & 65: Hiện nhầm `t('auth.verify_code_label')` làm nội dung lỗi và `t('common.success')` làm cả tiêu đề lẫn nội dung thông báo gửi lại mã.
- [ ] **`P2` `[A11y/UX]` `Register.tsx`:** Thiếu kiểm tra `minLength={6}` cho mật khẩu (khác với `ForgotPassword.tsx`), không có ô xác nhận mật khẩu, và lines 30, 33, 51 hardcode tiếng Anh.
- [ ] **`P2` `[CSS/Consistency]` `ForgotPassword.tsx`:** Line 134 không lọc chỉ-nhập-số như `VerifyEmail.tsx:111`; line 146 hardcode placeholder `"At least 6 characters"`.

### `frontend/src/views/decks/` (`DecksPage.tsx`, `DeckDetailModal.tsx`, `DecksPage.css`)
- [ ] **`P1` `[Hardcode/i18n]` 100% hardcode tiếng Việt:** Cả `DecksPage.tsx` và `DeckDetailModal.tsx` bỏ qua hoàn toàn `i18n` (trừ `common.success`/`common.error`).
- [ ] **`P1` `[Performance]` Search bắn API trên từng ký tự (không debounce):** `DecksPage.tsx:24-26` truyền thẳng `search` vào `useGetCuratedDecksQuery`.
- [ ] **`P2` `[UI/Overflow]` & `[A11y/UX]` trong `DeckDetailModal.tsx`:**
  - Line 125 luôn hiển thị `"1-Click Import Tất Cả Từ Vựng"` kể cả khi user đã bỏ tick bớt từ; thiếu nút "Chọn tất cả / Bỏ chọn tất cả" (không đồng nhất với `AiExtractModal`).
  - Line 94 (hàng tiêu đề từ + phiên âm + badge + loa) và line 116 (hàng nút hành động) thiếu `flexWrap: 'wrap'` → dễ tràn ngang trên mobile.
  - Line 101 gọi `speakText(word.word)` không dùng `audioSettings` và bỏ qua `word.audioUrl`.
  - Line 77 dùng `key={word.word}` và gọi `selectedWords.includes(...)` 3 lần mỗi dòng (nên dùng `Set`).
- [ ] **`P2` `[UI/Overflow]` Ảnh bìa deck thiếu fallback lỗi:** `DecksPage.tsx:97` không có `loading="lazy"` và không xử lý `onError` khi URL `coverImage` hỏng.

### `frontend/src/views/games/` (`MatchGame.tsx`, `MatchGame.css`)
- [ ] **`P0` `[Logic/Bug]` Gọi API lưu điểm 2 lần trong `StrictMode` (side-effect bên trong state updater):**
  - Lines 114–129 gọi `playSound('win')`, `setLastSessionPayload`, `saveGameSession(payload)` (`POST /games/session`) và `setTimeout` **bên trong callback của `setMatchedIds(prev => ...)`**.
  - Vì `main.tsx:12` bật `<StrictMode>`, updater chạy 2 lần ở dev → gửi đúp phiên chơi lên backend và phát tiếng thắng 2 lần.
- [ ] **`P1` `[API/Mapping]` Thiếu xử lý lỗi load từ & chỉ lấy tối đa 100 từ:** Line 29 không đọc `isError`/`refetch` của `useGetWordsQuery({ limit: 100 })`; không hiển thị đồng hồ đếm thời gian trên UI dù thời gian là tiêu chí xếp hạng trên Leaderboard.
- [ ] **`P1` `[UI/Overflow]` Vi phạm tương phản WCAG trên thẻ đã ghép đúng:** `MatchGame.css:105-108` dùng `background: #55efc4; color: white;` (~1.5:1 contrast, gần như không đọc được chữ).
- [ ] **`P2` `[Logic/Bug]` & `[Hardcode/i18n]`:**
  - Lines 57 & 67 dùng `.sort(() => 0.5 - Math.random())` (xáo trộn lệch phân phối thay vì Fisher-Yates).
  - Line 107 so sánh theo `wordId`: nếu 2 từ trong ván có cùng nghĩa tiếng Việt, ghép vào thẻ có nghĩa giống hệt vẫn bị báo sai.
  - Lines 126 & 135 không cleanup `setTimeout` khi unmount / bấm chơi lại.
  - Line 112 gọi `speakText(enItem.text)` bỏ qua cài đặt audio.
  - Lines 210–212 hardcode tiếng Việt và nút `"Thử lại"` không có style.

### `frontend/src/views/guide/` (`WelcomePage.tsx`, `WelcomePage.css`)
- [ ] **`P0` `[Logic/Bug]` Dialog báo lỗi bị tự động đóng ngay lập tức:** Lines 23–25 (`useEffect(() => { closeDialog(); }, [closeDialog])`) kết hợp với việc `closeDialog` không memoized trong `DialogContext` khiến nếu `handleFinish` lỗi (line 39), alert lỗi mở ra sẽ bị đóng liền trong frame kế tiếp.
- [ ] **`P2` `[UI/Overflow]` & `[Performance]`:**
  - `WelcomePage.css:248` thêm `padding-bottom: 80px` trên mobile/tablet dù `Navbar` và `mobile-bottom-nav` đã bị ẩn trên `/welcome`, để lại khoảng trống thừa.
  - Lines 57–86 tạo lại mảng `slides` chứa JSX trên mỗi lần render.

### `frontend/src/views/profile/` (`ProfilePage.tsx`, `ProfilePage.css`)
- [ ] **`P1` `[Logic/Bug]` Dữ liệu profile mới sửa không hiển thị ở chế độ xem & dễ bị cũ khi reload:**
  - Lines 34–36 khởi tạo `useState` 1 lần duy nhất từ `user`. Nếu tải lại trang trực tiếp tại `/profile` (khi `getMe` chưa trả về xong), form Edit sẽ giữ giá trị rỗng/cũ.
  - Lines 106–115 (chế độ xem) hoàn toàn không hiển thị `bio`, `phone`, `location`, `timezone` sau khi người dùng đã nhập và lưu.
- [ ] **`P1` `[CSS/Consistency]` CSS trùng lặp và xung đột với `SettingsPage.css`:** `ProfilePage.css:182-370` chứa lại hàng loạt class toàn cục giống hệt tên trong `SettingsPage.css` (`.settings-main-card`, `.settings-list`, `.setting-item`, `.cute-switch`, `.settings-cute-select`...) nhưng khác giá trị (`padding: 32px 24px !important` vs `40px !important`), gây vỡ/lệch layout tùy thứ tự import.
- [ ] **`P2` `[Hardcode/i18n]`:** Lines 67, 69, 77, 82, 89, 95, 125, 222, 267 hardcode alert/placeholder tiếng Anh. Line 219 `dispatch(logout())` chưa reset RTK Query cache.

### `frontend/src/views/settings/` (`SettingsPage.tsx`, `LanguageSettingsPage.tsx`, `SettingsPage.css`)
- [ ] **`P1` `[Logic/Bug]` Input `Monthly study goal` bắn API liên tục & gây popup lỗi khi xóa số:**
  - `SettingsPage.tsx:96-103` gọi thẳng `handleSaveSetting('learning', { monthlyGoalDays: Number(event.target.value) })` trong `onChange` mà không có local state, không debounce, không chặn giá trị rỗng/ngoài `[1..31]`. Khi bấm Backspace xóa số `20` → gửi `0` → backend trả lỗi validation `Min(1)` và bật popup lỗi ngay lập tức.
  - Lines 93–94 hardcode tiếng Anh `"Monthly study goal"` và mô tả.
- [ ] **`P1` `[API/Mapping]` Thiếu UI cho các cấu hình backend đã hỗ trợ & lặp lại toggle:**
  - `soundEnabled` bị lặp ở **cả 2 trang**: `SettingsPage.tsx:74-89` và `LanguageSettingsPage.tsx:122-137`.
  - Chưa có UI chỉnh `audio.voiceLang` (giọng Mỹ/Anh), `audio.rate` (tốc độ đọc), `audio.pitch` (cao độ) và `preferences.darkTheme` dù `UpdateSettingsDto` đã hỗ trợ đầy đủ.
  - `SettingsPage.tsx:35` gửi `language` lên backend nhưng `SettingsService.getSettings` chưa trả lại và frontend không đọc để sync `i18n`.
- [ ] **`P1` `[UI/Overflow]` Dropdown `CuteSelect` bị cắt bởi `Card` & dùng biến CSS không tồn tại:**
  - `CuteSelect` nằm trong `<Card className="settings-main-card">` (có `overflow: hidden` từ `Card.css:8`) → menu chọn ngôn ngữ / mặt flashcard có thể bị cắt khuất.
  - `LanguageSettingsPage.tsx:107` và `SettingsPage.css:374` dùng `var(--secondary-soft)` (không được định nghĩa trong `:root`), khiến nền icon/hover bị trong suốt.
- [ ] **`P2` `[A11y/UX]` & `[Hardcode/i18n]`:**
  - Cả 2 trang chưa xử lý trạng thái `isLoading`/`isError` của `useGetSettingsQuery()`.
  - `LanguageSettingsPage.tsx:74, 88` hardcode lỗi tiếng Anh; nút xóa loại từ (line 212) thiếu `type="button"`.

### `frontend/src/views/stats/`

#### `StatsPage.tsx`, `StatsPage.css`, `StatsSkeleton.tsx`
- [ ] **`P1` `[CSS/Consistency]` File `StatsPage.css` phình to (3,264 dòng) & trùng lặp hàng chục selector:**
  - Hơn 25 selector bị khai báo lặp lại nhiều lần trong cùng file (`.activity-diary`, `.activity-main-grid`, `.goal-card-v2`, `.fun-stat-card`, `.daily-tip-card`, `.multi-segment-bar`, `.stats-page`, `.type-insight-card-v2`...), kèm 2 cặp `@keyframes` trùng tên ngay trong file (`popIn` lines 136 & 1384; `shimmer` lines 1284 & 3008). Nên tách CSS theo từng sub-component hoặc dùng CSS Modules.
- [ ] **`P2` `[Performance]` `StatsPage.tsx:38` gọi `useGetStudyStatsQuery()` kể cả khi đang ở `/stats/activity`**, trong khi `ActivityDetail.tsx:21` lại gọi thêm `useGetStudyStatsQuery({ year, month })` (2 query song song).

#### `components/dashboard/LeaderboardSection.tsx` & `LeaderboardSection.css`
- [ ] **`P0` `[UI/Overflow]` Ảnh avatar bị vỡ 404 trên toàn bộ Bảng Xếp Hạng:**
  - Lines 76–78 và 114–116 render `<img src={entry.user.avatar} ... />` bất cứ khi nào `entry.user.avatar` truthy.
  - Tuy nhiên trong LexiNote (`ProfilePage.tsx:18`), avatar người dùng là **emoji** (`'🐰'`, `'🦊'`...), KHÔNG phải URL ảnh → trình duyệt request `GET /🐰` trả `404` và hiển thị icon ảnh hỏng cho mọi người chơi! Cần kiểm tra `avatar.startsWith('http') || avatar.startsWith('/')` để phân biệt ảnh vs emoji.
- [ ] **`P1` `[UI/Overflow]` Bục vinh quang trên mobile đảo ngược thứ tự (#2 nằm trên #1):**
  - `LeaderboardSection.css:35-37` chuyển `.podium-container` thành 1 cột ở `max-width: 600px`, nhưng `.podium-card.first` vẫn giữ `order: 2` và `.second` giữ `order: 1` (lines 63, 70) → trên điện thoại, hạng 2 hiển thị trên hạng 1! Cần reset `order: unset` trong media query mobile.
- [ ] **`P1` `[CSS/Consistency]` Xung đột class với `Navbar.css` & dùng biến CSS không tồn tại:**
  - Class `.user-name` (`LeaderboardSection.css:145`) và `.user-avatar` (`LeaderboardSection.tsx:77`) trùng tên toàn cục với `Navbar.css:185, 198` (gây đè `display: none` / kích thước `44px` chéo nhau!).
  - Dùng `var(--primary-soft)`, `var(--background-soft)`, `var(--background-hover)` — không tồn tại trong `index.css`.
- [ ] **`P2` `[Hardcode/i18n]`:** Lines 35, 85, 120 hardcode `"🎮 Match Game"` và `"(Bạn)"`.

#### `components/dashboard/LearningProgress.tsx` & `components/details/MasteryDetail.tsx`
- [ ] **`P0` `[Logic/Bug]` Sai mẫu số tính phần trăm tiến độ (có thể vượt quá 100% / tràn thanh progress):**
  - `LearningProgress.tsx:15`: `const total = stats.totalReviewed || 1;` và `MasteryDetail.tsx:26, 29`: `stats.masteredCount / (stats.totalReviewed || 1)`.
  - Backend `review.service.ts:240` định nghĩa `totalReviewed` chỉ là **số từ đã từng được ôn** (`lastReviewed !== null`), trong khi `masteredCount + learningCount + newCount = totalWords`.
  - Ví dụ: user có 50 từ mới và mới ôn 2 từ → thanh "New" tính `50 / 2 * 100 = 2500%`! Phải chia cho `Math.max(stats.masteredCount + stats.learningCount + stats.newCount, 1)` (hoặc `stats.totalWords`).

#### `components/dashboard/AchievementsSection.tsx`
- [ ] **`P1` `[Hardcode/i18n]` 100% hardcode tiếng Anh:** Lines 31, 35, 43, 46, 88 (`"Loading achievements..."`, `"Achievements & Badges"`, `"Unlocked"`, `"Progress"`).
- [ ] **`P1` `[Logic/Bug]` Auto-unlock trong `useEffect` không có guard tránh gọi trùng:** Lines 20–26 bắn `POST /user/achievements/:id/unlock` mỗi khi `achievements` đổi reference mà không lưu `Set` các ID đã gửi request → ở `StrictMode` hoặc khi backend trả lỗi có thể spam request.
- [ ] **`P3` `[CSS/Consistency]`** Toàn bộ card dùng inline `style={{ ... }}` thay vì file CSS riêng.

#### `components/dashboard/CategoryInsights.tsx` & `components/details/TypesDetail.tsx`
- [ ] **`P2` `[Logic/Bug]` Không truyền `userSettings` cho `getTypeLabel` & chia cho 0 / mảng rỗng:**
  - `CategoryInsights.tsx:27` và `TypesDetail.tsx:44, 71` gọi `getTypeLabel(type.type, t)` thiếu tham số `user?.settings` → các loại từ tùy chỉnh (custom word types) hiển thị raw key thay vì nhãn người dùng đặt.
  - `TypesDetail.tsx:44` truy cập `sortedTypes[0].type` không kiểm tra `sortedTypes.length > 0`; phép chia `type.mastered / type.total` chưa guard `type.total > 0`.
  - `TypesDetail.tsx:14-23` thiếu icon cho `phrasal_verb`, `idiom`, `phrase`, `noun_phrase`, `verb_phrase`, `other`.

#### `components/dashboard/WeeklyActivityChart.tsx`
- [ ] **`P2` `[UI/Overflow]`** `.bar-tooltip` nằm gần đỉnh/cạnh có nguy cơ bị cắt khi đặt trên màn hình nhỏ; logic `day.date === todayStr` cần đảm bảo đồng bộ múi giờ với server (`review.service.ts:447` dùng giờ local của máy chủ backend, có thể lệch ngày so với trình duyệt người dùng ở múi giờ khác).

#### `components/details/ActivityDetail.tsx`
- [ ] **`P2` `[Logic/Bug]` & `[Hardcode/i18n]`:**
  - Line 63 hardcode avatar `<div className="avatar-placeholder">🐰</div>` thay vì `user?.avatar`.
  - Lines 111–115 trong bộ chọn tháng/năm cho phép chọn năm/tháng tương lai dù nút Next Month chặn tương lai (line 35).
  - Line 104 `.month-display` thiếu `role="button"`, `tabIndex`, và không đóng popup `.month-picker-popup` khi click ra ngoài hoặc nhấn `Escape`.
  - Line 21 thiếu xử lý `isError` cho query `monthlyStats`; line 209 dùng `new Date(day.date)` (parse UTC) khác với `WeeklyActivityChart.tsx:53` (parse local).

#### `components/details/FocusDetail.tsx`
- [ ] **`P1` `[API/Mapping]` Chức năng luyện tập từ yếu chỉ đang hardcode điều hướng chung:**
  - Lines 47 & 80: Bấm vào 1 từ yếu cụ thể hoặc nút `"Practice Weak Words"` đều chỉ gọi `navigate('/study')` (ôn toàn bộ từ đến hạn). Nếu không có từ nào đến hạn hôm nay, user bấm luyện từ yếu lại nhận thông báo `"Không có từ nào cần ôn"`.
  - **Cần bổ sung:** Hỗ trợ mode/query param (ví dụ `/study?mode=weak` hoặc `/study?wordIds=...`) kết hợp endpoint/query ở backend để ôn trực tiếp danh sách từ hay sai.
  - Line 41: `confidence = Math.max(100 - w.wrongCount * 10, 10)` là công thức hardcode ở frontend, chưa phản ánh `correctCount` hay `easeFactor` thực tế.

#### `components/details/PerformanceDetail.tsx`
- [ ] **`P2` `[A11y/UX]` Biểu đồ xu hướng mini không có nhãn ngày/tooltip:** Lines 48–57 render 7 cột `.trend-bar` không có nhãn thứ/ngày hay `title`/tooltip cho người dùng biết giá trị cụ thể của từng cột.

---

## 9. Lộ trình cải thiện đề xuất (Phased Roadmap)

### Giai đoạn 1 — Sửa các lỗi P0 (Ưu tiên làm ngay)
- [ ] `StudyMode.tsx`: Snapshot `sessionQueue` khi vào phiên học (sửa lỗi nhảy cóc 50% từ) + escape RegExp ở chế độ Writing.
- [ ] `MatchGame.tsx`: Tách side-effect (`recordGameSessionFull`, `playSound('win')`) ra khỏi `setMatchedIds` updater.
- [ ] `LeaderboardSection.tsx`: Phân biệt avatar emoji vs URL ảnh để sửa vỡ hình 404.
- [ ] `LearningProgress.tsx` & `MasteryDetail.tsx`: Đổi mẫu số sang tổng số từ (`mastered + learning + new`).
- [ ] `DialogContext.tsx`: Bọc `useCallback` / `useMemo` cho context để sửa lỗi tự đóng dialog ở `WelcomePage` và giảm re-render toàn app.
- [ ] `apiSlice.ts`: Thêm mutex/lock chống race condition khi refresh token 401.
- [ ] `CuteSelect.tsx`: Sửa lỗi mojibake `âœ¨` → `✨`.

### Giai đoạn 2 — Sửa các lỗi P1 (API Mapping, UX & Hiệu năng chính)
- [ ] Thêm debounce cho ô search ở `Library.tsx`, `DecksPage.tsx` và input `monthlyGoalDays` ở `SettingsPage.tsx`.
- [ ] `WordImport.tsx` & `Library.tsx`: Chia batch tối đa 100 từ khi Bulk Import/Delete; bỏ giới hạn `limit = 100` khi Export Excel; dynamic import `xlsx`.
- [ ] `FocusDetail.tsx` + `StudyMode.tsx`: Xây dựng luồng ôn riêng từ yếu (`/study?mode=weak`) thay vì chỉ `navigate('/study')`.
- [ ] `SettingsPage.tsx` & `LanguageSettingsPage.tsx`: Gỡ trùng lặp `soundEnabled`, thêm UI cho `voiceLang`/`rate`/`pitch` (và cân nhắc `darkTheme`), đồng bộ `language` với backend, fix overflow `CuteSelect` trong `Card`.
- [ ] `ProfilePage.tsx`: Hiển thị `bio`, `phone`, `location`, `timezone` ở chế độ xem; đồng bộ lại state khi `user` cập nhật; dọn CSS trùng lặp với `SettingsPage.css`.
- [ ] `StudyMode.css` & `LeaderboardSection.css`: Sửa tràn mặt sau flashcard, sửa thứ tự media query thanh chọn mode, sửa thứ tự podium trên mobile, tách class tránh đè `Navbar.css`.
- [ ] `authSlice.ts`: Bọc `try/catch` cho `localStorage` và reset RTK Query cache khi `logout`.
- [ ] `useSound.ts`, `CountUp.tsx`, `Navbar.tsx`, `App.tsx`: Cache/local audio SFX, cleanup `requestAnimationFrame`, đưa `NavLinks` ra ngoài `Navbar`, thêm `React.lazy` + `ErrorBoundary`.
- [ ] Đồng bộ toàn bộ i18n (bổ sung 9 key thiếu ở `vi/profile.json`, 15 key thiếu ở cả 2 ngôn ngữ, và i18n hóa `DecksPage`, `AiExtractModal`, `AchievementsSection`, `StudyMode`).

### Giai đoạn 3 — Chuẩn hóa UI, CSS & Nợ kỹ thuật (P2 / P3)
- [ ] Dọn & tách `StatsPage.css` (3,264 dòng), đổi tên các `@keyframes` trùng (`bounce`, `float`, `slideUp`, `popIn`, `shimmer`), định nghĩa `.btn-spinner`, bỏ biến CSS không tồn tại (`--secondary-soft`, `--surface`, `--background-soft`, `--primary-soft`).
- [ ] Đồng bộ `speakText` hỗ trợ `word.audioUrl` + `audioSettings` ở mọi màn hình (`Library`, `MatchGame`, `DeckDetailModal`).
- [ ] Hiển thị `phonetic` & `synonyms`/`antonyms` trên thẻ từ ở `Library.tsx`, sửa màu nút Bulk Delete và tương phản `.match-item.matched`.
- [ ] Nâng `z-index` của `Modal`/`Dialog` cao hơn `Navbar`; hoàn thiện keyboard navigation cho `CuteSelect`, `Navbar` dropdown, `ActivityDetail` month picker.
- [ ] Sửa `package.json`: gỡ `@types/react-router-dom` v5, xử lý xung đột `typescript` vs `typescript-eslint`, cấu hình `vitest` cho các file `*.spec.ts(x)` và xóa các file asset mẫu thừa.
