# LexiNote Frontend Functionality Audit (Remaining Open Items)

Ngày rà soát gốc: 2026-10-18  
Ngày đối chiếu & dọn các task đã xong: 2026-11-28  
Phạm vi: `frontend/`, đối chiếu với client API và DTO/service tương ứng trong `backend/`.  
> Xem thêm backlog chi tiết theo cấu trúc thư mục hiện tại tại [`frontend-backlog.md`](frontend-backlog.md).

---

## 1. Các vấn đề còn tồn đọng

### P1 — Profile còn thiếu hiển thị & phần mở rộng bảo mật

- `ProfilePage.tsx` đã có form sửa `bio`, `phone`, `location`, `timezone` và email read-only (khớp `UpdateProfileDto`), nhưng chế độ xem (khi chưa bấm Edit) chưa hiển thị các trường này và state edit chưa đồng bộ lại nếu `getMe` tải xong sau khi trang mount.
- Nếu scope yêu cầu bảo mật/tài khoản nâng cao: chưa có quản lý phiên đăng nhập/thiết bị (`active sessions / revoke other sessions`) và luồng đổi email kèm xác thực.

### P1 — Settings chưa được expose & áp dụng đồng bộ trên toàn app

- `LanguageSettingsPage.tsx` mới có toggle `autoSpeak`; chưa có UI chỉnh `audio.voiceLang`, `audio.rate`, `audio.pitch` dù backend DTO & `StudyMode` đã hỗ trợ.
- `SettingsPage.tsx` chưa có UI / CSS cho `preferences.darkTheme` (hoặc cần gỡ field khỏi backend nếu bỏ khỏi scope).
- `SettingsPage.tsx` gọi API `PATCH /settings` trực tiếp ở mỗi phím gõ trên input `monthlyGoalDays` mà chưa validate local / debounce.
- `Library.tsx`, `MatchGame.tsx`, `DeckDetailModal.tsx` gọi `speakText(word)` chưa áp dụng `audio.{voiceLang, rate, pitch}` từ settings.

### P1 — Hiển thị metadata của từ vựng chưa đồng nhất trên UI

- `WordForm`, `WordImport`, `AiExtractModal` và backend `WordService` đã hỗ trợ lưu `phonetic`, `audioUrl`, `synonyms`, `antonyms`.
- Còn thiếu: hiển thị `phonetic`, `synonyms`/`antonyms` trên thẻ từ ở `Library.tsx`, và ưu tiên phát `word.audioUrl` trong `utils/speech.ts` (fallback về TTS nếu không có).

### P1 — Error state còn sót ở một số trang phụ

- Dashboard, Library, StudyMode, Stats và Decks đã có `isError` + `retry`.
- Còn thiếu `isError`/retry ở: `MatchGame.tsx` (`useGetWordsQuery`), `SettingsPage.tsx` & `LanguageSettingsPage.tsx` (`useGetSettingsQuery`), và `ActivityDetail.tsx` (`useGetStudyStatsQuery`).

### P2 — Deck import chọn từng từ còn thiếu hoàn thiện UX

- `DeckDetailModal.tsx` đã có checkbox chọn từng từ và gửi `words: selectedWords`.
- Còn thiếu: nút "Chọn tất cả / Bỏ chọn tất cả" và cập nhật nhãn nút Import theo số từ thực tế đã chọn (hiện vẫn ghi cố định `"1-Click Import Tất Cả Từ Vựng"`).

### P2 — i18n chưa hoàn chỉnh

- Nhiều màn hình vẫn hardcode chuỗi trực tiếp: `DecksPage`, `DeckDetailModal`, 4 chế độ học trong `StudyMode`, `AchievementsSection`, `AiExtractModal`, và một số alert/placeholder ở `ProfilePage`, `SettingsPage`, `WordForm`.
- Thiếu 9 key trong `vi/profile.json` và 15 key được gọi trong code ở cả `en/` lẫn `vi/`.

### P2 — Accessibility còn vài điểm nhỏ

- `Card`, `Modal` và phần lớn icon buttons đã được bổ sung semantics & `aria-label`.
- Còn thiếu: keyboard support cho Flashcard click container (`StudyMode.tsx`), popup chọn tháng (`ActivityDetail.tsx`), di chuyển phím mũi tên trong danh sách option của `CuteSelect.tsx`, và tránh truyền `title=""` tạo heading rỗng trong `Dialog.tsx`.

### P2 — Frontend test infrastructure chưa hoàn chỉnh

Repo có các file `*.spec.ts(x)` và `src/test/setup.ts` import Vitest, nhưng:

- `frontend/package.json` chưa có script `test`.
- `frontend/package.json` chưa khai báo `vitest` và `@testing-library/*` trong `devDependencies`.
- `frontend/vite.config.ts` chưa có test config/setup.

---

## 2. Các điểm kỹ thuật cần harden

- Refresh token flow trong `frontend/src/store/apiSlice.ts` chưa có mutex cho nhiều request đồng thời cùng nhận `401` (nguy cơ gọi `/auth/refresh` song song gây revoke token).
- Sound effect trong `frontend/src/hooks/useSound.ts` đang dùng URL CDN bên ngoài (`mixkit.co`) và tạo `new Audio()` mỗi lần phát; nên chuyển sang local asset + cache/preload.
- Nhiều page lớn (`App.tsx`, `Library.tsx`, `StudyMode.tsx`) vẫn trộn data fetching, business logic và presentation trong một file; nên tách dần sang custom hooks và `React.lazy`.

---

## 3. Acceptance checklist còn lại

- [ ] Profile hiển thị đầy đủ các field (`bio`, `phone`, `location`, `timezone`) ở chế độ xem và đồng bộ state đúng sau khi reload.
- [ ] Settings expose đầy đủ `audio.{voiceLang, rate, pitch}` (và quyết định giữ/bỏ `darkTheme`); `monthlyGoalDays` có validate local + debounce; TTS áp dụng settings xuyên suốt mọi màn hình.
- [ ] Thẻ từ trong Library hiển thị `phonetic`/`relations` và phát được `audioUrl` khi có.
- [ ] Các trang phụ (`MatchGame`, `SettingsPage`, `LanguageSettingsPage`, `ActivityDetail`) có trạng thái lỗi + retry rõ ràng.
- [ ] `DeckDetailModal` có Select All / Deselect All và hiển thị đúng số lượng từ sẽ import.
- [ ] English/Vietnamese không còn string hardcode hay thiếu key trong các flow chính.
- [ ] Unit/component tests chạy được từ `frontend` bằng một command duy nhất (`vitest`).
- [ ] Refresh token flow có mutex chống race condition và âm thanh dùng local asset được cache.
