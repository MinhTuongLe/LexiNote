# LexiNote Admin Dashboard — Báo Cáo Rà Soát & Backlog Cải Thiện (Round 2)

> **Phạm vi:** Thư mục `dashboard/` (đối chiếu với admin API tại `backend/src/dashboard/` và các service dùng chung ở `backend/src/client/`).  
> **Ngày rà soát đợt 2 (sau PR #54 / commit `7880665`):** 2026-11-29  
> **Lưu ý:** Commit `7880665` đã xử lý trọn bộ backlog đợt 1; danh sách dưới đây ghi nhận **39 vấn đề mới hoặc hồi quy / thiếu sót còn lại** đã được xác minh trực tiếp trong mã nguồn hiện tại.

### Tổng quan mức độ ưu tiên
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **2** | Race condition 401 refresh ở `dashboardApi.ts` gây double-refresh / kích hoạt `token_theft` xóa sạch phiên; admin tự Reset Password khóa chính mình & `PATCH /management/users/:id` thiếu `assertNotSelf`. |
| **`P1` (High)** | **14** | `ProfilePage` bị `meData` cache cũ ghi đè sau khi lưu; `changePassword` không invalidate `['Admin']`; `ProtectedRoute` logout khi lỗi 5xx/mạng; bật/tắt trạng thái user đang `banned` làm hỏng state; lọc loại từ lệch normalize; `ModerationPage` bỏ qua `?search=`; `TrashPage` bulk restore làm mất mật khẩu tạm; `DeckManagementPage` lỗi load detail dễ xóa sạch từ; không thể xóa trắng field optional; `ConfirmModal` tự đóng khi lỗi; CSV export bỏ qua filter trên cả 5 trang. |
| **`P2` (Medium)** | **15** | Lệch số cột table skeleton sau khi thêm checkbox; `Card` `py-4 gap-4` làm hở header/footer; nút hành động ẩn trên tablet cảm ứng; đếm sai `All (N)`; thiếu `isError` trên mọi trang dữ liệu; `EmailPreviewModal` chưa dùng `ReModal`; thiếu xác nhận bật Maintenance Mode; `AdminLayout` chưa hiển thị avatar; thiếu `"strict": true` ở `tsconfig`; các lỗ hổng A11y (`ReModal`, `StatusBadge`, mobile drawer, `Tooltip`, `Toast`). |
| **`P3` (Low)** | **8** | Cờ `autoBackup`/`debugMode` chưa gắn logic thực thi; `autoEnrich` no-op; `AuditLogPage` thừa query & filter `SYSTEM_CONFIG` rỗng; `SettingsPage` chưa check dirty; tài sản tĩnh & `tailwind.config.js` thừa; độ phủ Vitest còn mỏng. |

### Quy ước nhãn phân loại
`[API/Mapping]` · `[Logic/Bug]` · `[UI-Only/Hardcode]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## 1. App Router & Store (`dashboard/src/App.tsx`, `dashboard/src/store/`)

- [ ] **`P0` `[API/Mapping]` `[Logic/Bug]` Race condition 401 refresh trong `baseQueryWithReauth` có thể double-refresh hoặc kích hoạt `token_theft` (`store/api/dashboardApi.ts:38-106`):**
  - Không lưu lại `tokenUsed` trước lời gọi `baseQuery` đầu tiên. Khi 2 request cùng gửi token hết hạn `T1`, Request A refresh xong (`T1→T2`, `R1→R2`) và xóa `refreshPromise = null`, Request B trả 401 muộn vài ms lại gọi `/auth/refresh` lần 2 (đặc biệt nguy hiểm khi mở nhiều tab cùng dùng `localStorage`, gửi lại `R1` sẽ kích hoạt `error.auth.token_theft` ở backend và đá toàn bộ phiên admin). Ngoài ra `isAuthBypassRoute` (`L45-49`) thiếu `/auth/logout`.
  - **Fix:** Ghi nhận `tokenUsed` trước request; nếu khi nhận 401 thấy `state.auth.token !== tokenUsed` thì retry thẳng không gọi `/auth/refresh`; thêm `/auth/logout` vào `isAuthBypassRoute`.
- [ ] **`P1` `[Logic/Bug]` `ProtectedRoute` đăng xuất admin khi lỗi mạng/5xx và cho phép mount `<Outlet />` nếu `localStorage` thiếu `role` (`App.tsx:32-66`):**
  - `if (isError)` (`L47-52`) gọi `logout()` cho mọi lỗi `GET /auth/me` (gồm cả `FETCH_ERROR` hoặc `500/502/503`). Đồng thời `if (user?.role && user.role !== 'ADMIN')` (`L58`) cho lọt trường hợp `user.role` bị thiếu/falsy.
  - **Fix:** Chỉ logout khi status `401`/`403` (hiển thị banner thử lại cho lỗi mạng/5xx); yêu cầu bắt buộc `user?.role === 'ADMIN'` mới render `<Outlet />`.
- [ ] **`P1` `[API/Mapping]` `updateUser` và `changePassword` thiếu `invalidatesTags: ['Admin']` (`store/api/usersApi.ts:118-125`, `store/api/authApi.ts:48-57`, `pages/ProfilePage.tsx:43-93`):**
  - `ProfilePage` ưu tiên `const user = meData || storedUser` (`L50`). Khi lưu hồ sơ bản thân qua `updateUser`, `['Admin']` không bị invalidate nên UI vẫn hiện dữ liệu cũ; khi remount, `useEffect` (`L62-66`) còn ghi đè Redux + `localStorage` ngược lại bằng `meData` cũ!
  - `changePassword` không invalidate `['Admin']` trong khi backend đã xóa toàn bộ `refreshToken` → danh sách `Active Sessions` hiển thị phiên ma và Redux giữ `refreshToken` đã chết.
  - **Fix:** Invalidate `['Admin']` ở cả `updateUser` và `changePassword`; sau `changePassword` cấp token mới hoặc yêu cầu đăng nhập lại sạch sẽ.
- [ ] **`P2` `[API/Mapping]` Export thừa `useLazyGetMailPreviewQuery` & kiểu `updateWord` quá rộng (`usersApi.ts:217`, `wordsApi.ts:108`):**
  - `wordsApi.ts:108` dùng `Partial<WordItem>` (bao gồm `id`, `ownerId`, `moderationStatus`, `reviews`...) sẽ gây `400` với `forbidNonWhitelisted` nếu truyền nhầm. Thu hẹp về `Pick<Partial<WordItem>, 'word' | 'meaningVi' | 'type' | 'example' | 'phonetic' | 'audioUrl'>` và xóa export thừa.

---

## 2. Layout & Shared Components (`dashboard/src/layout/`, `dashboard/src/components/`)

### `dashboard/src/layout/AdminLayout.tsx`
- [ ] **`P2` `[UI/Overflow]` `[Missing-Feature]` Avatar admin (emoji / ảnh URL) đã lưu ở `ProfilePage` không hiển thị trên `AdminLayout` (`AdminLayout.tsx:247-249, 317-319, 439-441`):** Cả 3 vị trí avatar (mobile drawer, sidebar footer, topbar pill) vẫn hardcode chữ cái đầu của `fullName`. Nên tách component `<UserAvatar />` dùng chung (có `onError` fallback).
- [ ] **`P2` `[A11y/UX]` Mobile sidebar drawer vẫn focus được bằng phím Tab khi đang đóng & không đóng bằng `Escape` (`AdminLayout.tsx:183-265`):** Cần gắn `aria-hidden={!isMobileMenuOpen}` + `inert` (hoặc conditional render), thêm listener `Escape` và trả focus về nút hamburger.
- [ ] **`P3` `[CSS/Consistency]` `[Logic/Bug]` Xung đột class `flex hidden sm:flex` (`L442`), double-click Sign Out (`L79-89`), và quick-search rỗng (`L109-112`):** Sửa class thành `hidden sm:flex ...`, khóa nút Sign out theo `isLoading`, và tránh điều hướng `?search=` rỗng.

### `dashboard/src/components/ui/` & `components/common/`
- [ ] **`P1` `[Logic/Bug]` `[A11y/UX]` `ConfirmModal` tự đóng dù `onConfirm` thất bại, rò rỉ unhandled rejection & render `<h2>` rỗng (`ConfirmModal.tsx:41-50`):**
  - `handleConfirm` gọi `await onConfirm(); onClose();` — khi caller bắt lỗi bằng toast không throw (`OverviewPage`, `UserManagementPage`, `TrashPage`), modal vẫn tự đóng; nếu throw lại thành unhandled rejection. Đồng thời truyền `title=""` cho `ReModal` tạo một thanh header trống có `<h2 id={titleId}></h2>` rỗng làm hỏng `aria-labelledby`.
- [ ] **`P2` `[A11y/UX]` `ReModal` thiếu keyboard focus trap `Tab`/`Shift+Tab` (`ReModal.tsx:37-71`):** Focus thoát ra ngoài backdrop khi nhấn Tab. Cần khóa vòng lặp focus trong `dialogRef` cho modal ở đỉnh `openModalStack`.
- [ ] **`P2` `[UI/Overflow]` `[A11y/UX]` `EmailPreviewModal` nằm ngoài `ReModal` stack, thiếu `isError` & dùng `sandbox="allow-same-origin"` (`EmailPreviewModal.tsx:65-89, 215-220`):**
  - Nhấn `Escape` khi chồng lên modal khác sẽ đóng cả hai; thiếu khóa scroll body; khi API lỗi hiện iframe trắng với `"Loading subject..."`; nên đổi sang `ReModal` + `sandbox=""` + escape HTML ở backend `mail.templates.ts`.
- [ ] **`P2` `[CSS/Consistency]` `Card` mặc định `py-4 gap-4` làm hở khoảng trắng 16px ở các bảng/section full-bleed (`card.tsx:15`):** Ảnh hưởng `UserManagementPage`, `AuditLogPage`, `TrashPage`, `SystemConfigPage`, `ProfilePage`, `SettingsPage`. Cần thêm `py-0 gap-0` cho các `<Card>` chứa header/table/pagination tràn viền.
- [ ] **`P2` `[UI/Overflow]` Lệch số cột Table Skeleton sau khi thêm cột checkbox ở PR #54 (`table-skeletons.tsx:9-147`):**
  - `UserTableSkeleton` có 6 cột vs bảng 7 cột; `TrashTableSkeleton` có 5 cột vs bảng 6 cột; `AuditTableSkeleton` 6 cột đang dùng lại cho tab Archive 4 cột ở `AuditLogPage.tsx:447`.
- [ ] **`P2` `[A11y/UX]` Lỗ hổng A11y ở `StatusBadge`, `Tooltip`, `Toast`, `Pagination`:**
  - `StatusBadge.tsx:20`: dùng `<span onClick>` không thao tác được bằng bàn phím (đổi sang `<button type="button">` khi có `onClick`).
  - `Tooltip.tsx:34-48`: tọa độ fixed chưa clamp theo viewport (bị cắt ở rìa phải) và không ẩn khi cuộn trang.
  - `Toast.tsx:54-56,84`: thiếu `role="status"` / `aria-live="polite"` và không dọn timer khi đóng sớm/unmount.
  - `Pagination.tsx:77-87`: nút trang hiện tại thiếu `aria-current="page"`.

---

## 3. LoginPage (`dashboard/src/pages/LoginPage.tsx`)

- [ ] **`P2` `[Logic/Bug]` `[A11y/UX]` Không `.trim()` email/resetToken, `<label>` không gắn `htmlFor`, bước Reset ẩn email đích & thiếu nút Resend (`LoginPage.tsx:59,78,91,171-317`):** Dán email/OTP dư khoảng trắng bị lỗi 400; bước đặt lại mật khẩu nên hiển thị email đang reset, nút gửi lại mã và nút hiện/ẩn `newPassword`.

---

## 4. OverviewPage (`dashboard/src/pages/OverviewPage/`)

- [ ] **`P1` `[API/Mapping]` `[Logic/Bug]` `Export Summary` bỏ qua `startDate`/`endDate` tùy chỉnh (`OverviewPage.tsx:132-140`, `analyticsApi.ts:102-104`):** Luôn gọi `exportAnalytics({ range: timeRange })` dù backend `AnalyticsExportQueryDto` đã hỗ trợ `startDate`/`endDate`; nút Export cũng chưa có trạng thái loading/disabled.
- [ ] **`P1` `[Logic/Bug]` `[A11y/UX]` Khoảng ngày không hợp lệ (`startDate > endDate` hoặc >366 ngày) fail ngầm thành `"No chart activity in this period"` (`OverviewPage.tsx:53-65, 311-349`, `useOverview.ts:11-28, 114`):** `OverviewPage` không hiển thị `error` từ `useOverview`. Cần validate client-side + render banner lỗi có nút Retry.
- [ ] **`P3` `[UI/Overflow]` Chú thích biểu đồ (legend) luôn hiển thị cả 4 series khi đang lọc 1 metric (`OverviewPage.tsx:403-420`):** Làm mờ hoặc ẩn các series không được chọn.

---

## 5. UserManagementPage (`dashboard/src/pages/UserManagementPage/`)

- [ ] **`P0` `[Logic/Bug]` `[API/Mapping]` Admin có thể tự Reset Password khóa chính mình & `PATCH /management/users/:id` thiếu `assertNotSelf` (`UserManagementPage.tsx:660-670`, `UserDetailModal.tsx:272-283`, `backend/src/dashboard/management/management.service.ts:444-462, 508-550`):**
  - Nút `Reset Password` ở cả bảng và modal chi tiết không có `disabled={isSelf}`, và backend `resetPassword()` chưa gọi `this.assertNotSelf(id, actor)`. Đồng thời `management.service.ts:update()` cho phép gửi `role`/`isActive` mà không chặn tự hạ quyền/tự khóa.
- [ ] **`P1` `[Logic/Bug]` Bấm Toggle Status trên user đang `BANNED` trong `UserDetailModal` làm hỏng trạng thái (`UserDetailModal.tsx:242-255`, `management.service.ts:665-695`):**
  - `toggleStatus` bật `isActive: true` mà không xóa `status: 'banned'` / `banReason` → user qua mặt được `JwtStrategy` nhưng bảng vẫn hiện `"Banned"`. Cần thay nút đó bằng badge `Banned` + nút `Unban` khi `user.status === 'banned'`, và chặn ở backend `toggleStatus`.
- [ ] **`P1` `[API/Mapping]` `[Logic/Bug]` Xuất CSV Users gộp nhầm `BANNED` với `INACTIVE` và bỏ qua filter `verified` (`UserManagementPage.tsx:268-280`, `usersApi.ts:194-196` vs `ExportUsersQueryDto`):** Cần bổ sung `status` và `isEmailVerified` cho `ExportUsersQueryDto`, `management.service.ts:exportUsers` và truyền từ UI.
- [ ] **`P1` `[Logic/Bug]` Bulk `"Verify Email"` đếm nhầm user đã verify là thành công; gõ ô tìm kiếm không xóa `selectedUserIds` (`UserManagementPage.tsx:132-141, 404`):** Chỉ tăng `succeeded` khi thực sự gọi API (tách biến `skipped`), và clear `selectedUserIds` mỗi khi `search` thay đổi.
- [ ] **`P2` `[Missing-Feature]` `[UI/Overflow]` Thiếu trạng thái `isError`, thiếu `onError` ảnh avatar, đếm cả phiên hết hạn vào "Active Sessions" & thiếu `isLoading` ở modal đổi role (`useUsers.ts:76`, `UserManagementPage.tsx:530-535,561,765-773`, `UserDetailModal.tsx:93,213,222,460`, `UserFormModal.tsx:124-130`):** Bổ sung error/retry UI, `onError` fallback cho `<img>`, lọc `!s.isExpired` khi đếm Active Sessions, truyền `isUpdatingRole` vào `ConfirmModal`, và gợi ý `minLength={6}` ở ô mật khẩu optional.

---

## 6. WordLibraryPage (`dashboard/src/pages/WordLibraryPage/`)

- [ ] **`P1` `[API/Mapping]` `[Logic/Bug]` Bộ lọc loại từ sidebar lệch với giá trị `type` chưa chuẩn hóa trong DB (`useWords.ts:45-54`, `backend/src/dashboard/words/words.service.ts:112-114, 253-268`):** `getDistinctWordTypes` gộp `'adj'→'adjective'`, `'Noun'/'n'→'noun'`, nhưng `getAllWords` lọc chính xác phân biệt hoa-thường `where.type = type`, khiến click `adjective`/`adverb` trả rỗng với từ do client tạo.
- [ ] **`P1` `[Logic/Bug]` Unhandled Promise rejection ở `WordRelationModal.handleAdd` (`WordRelationModal.tsx:29-33, 106`, `WordLibraryPage.tsx:190-210`):** `onAddRelationSubmit` rethrow lỗi nhưng `handleAdd` không có `try/catch`; nút xóa relation thiếu `type="button"`, `aria-label` và trạng thái đang xử lý; ô nhập chưa bọc `<form>` nên Enter không submit.
- [ ] **`P1` `[Logic/Bug]` Không thể xóa trắng `phonetic`/`audioUrl` khi sửa từ & Export CSV bỏ qua filter `moderationStatus` (`WordFormModal.tsx:72-80`, `WordLibraryPage.tsx:311-328`):**
  - `phonetic.trim() || undefined` bỏ qua field khi xóa trống; cần gửi `""` và backend chuyển `"" → null`.
  - `handleExportWords` và `ExportWordsQueryDto` thiếu `moderationStatus`.
- [ ] **`P2` `[Logic/Bug]` `[UI/Overflow]` `?ownerId=abc` gửi `NaN` (400), giữ chọn ngầm khi đổi search/owner, nút hành động bị ẩn trên tablet cảm ứng & thiếu `isError` (`useWords.ts:20,47`, `WordLibraryPage.tsx:524,625,634`):**
  - Validate `Number.isInteger(parsed) && parsed > 0`; clear `selectedWordIds` khi đổi search/owner; đổi `md:opacity-0` sang `[@media(hover:hover)]:opacity-0`; bổ sung error banner.
- [ ] **`P3` `[UI-Only/Hardcode]` `[Missing-Feature]` `WordImportModal` thiếu đếm ký tự/giới hạn 10,000, chọn loại từ mặc định & ghi chú trạng thái `PENDING` (`WordImportModal.tsx:13-65`):** Đồng thời backend `autoEnrich` đang là no-op (xem `backend-backlog.md`).

---

## 7. DeckManagementPage (`dashboard/src/pages/DeckManagementPage/`)

- [ ] **`P1` `[Logic/Bug]` Lỗi tải chi tiết Deck ở chế độ Edit dễ ghi đè xóa sạch từ; nút `Cancel` không xóa `editingDeckId`; không xóa trắng được field optional (`DeckManagementPage.tsx:71-88, 124-131, 210-235`):**
  - Không bắt `isError` từ `useGetAdminDeckByIdQuery` → khi fetch lỗi, `rawWords` rỗng, bấm Save sẽ chạy `deckWord.deleteMany` xóa sạch từ của Deck!
  - Nút `Cancel` (`L220`) chỉ gọi `setIsFormOpen(false)` mà quên `setEditingDeckId(null)`.
  - `description`/`level`/`coverImage` gửi `|| undefined` nên không xóa trống được (trong khi backend đã hỗ trợ chuyển `"" → null`).
- [ ] **`P2` `[Missing-Feature]` `[UI/Overflow]` Thiếu kiểm tra giới hạn 200 từ (`@ArrayMaxSize(200)`), lệch hoa-thường `category`, chưa hiển thị `coverImage`, thiếu `isError` & phân trang (`DeckManagementPage.tsx:50, 117-122, 190-204, 244, 374-424`):** Thêm bộ đếm `<= 200` từ, chuẩn hóa `category` in hoa hoặc dùng combobox, hiển thị ảnh bìa có `onError` fallback và banner lỗi.

---

## 8. ModerationPage (`dashboard/src/pages/ModerationPage/`)

- [ ] **`P1` `[Logic/Bug]` `ModerationPage` bỏ qua hoàn toàn `?search=` từ Quick Search toàn cục (`ModerationPage.tsx:1-78` vs `AdminLayout.tsx:107-108`):** `mod:term` điều hướng đến `/dashboard/moderation?search=term` nhưng trang chưa đọc `useSearchParams()`.
- [ ] **`P1` `[Logic/Bug]` `Edit & Approve` không xóa trắng được `example`/`phonetic`, mở khóa nút quá sớm khi đang approve & nút `Approve Entry` thiếu guard chống bấm đúp (`ModerationPage.tsx:81, 116-124, 197-215, 281-286, 591-598`):** Cần theo dõi `isApproving` / `approvingId`, giữ disable suốt cả 2 bước save + approve và gửi `""` khi xóa trường optional.
- [ ] **`P2` `[Logic/Bug]` `[UI/Overflow]` Nút `All (N)` hiển thị nhầm số đếm đã lọc; lỗi API hiện màn hình xanh `"Moderation Queue Clear!"`; mô tả sai ở `RejectModerationModal` (`ModerationPage.tsx:72, 338-345, 405, 459-468`, `RejectModerationModal.tsx:58-72`, `RequestEditModal.tsx:58-65`):**
  - Chỉ hiển thị `({meta.total})` trên `All` khi `qualityFilter === 'ALL'`; thêm màn hình lỗi cho `isError`; sửa text `"and archived"` thành đúng hành vi chỉ đổi sang `REJECTED`; dùng `type="submit" form="..."` ở footer modal.

---

## 9. AuditLogPage (`dashboard/src/pages/AuditLogPage/AuditLogPage.tsx`)

- [ ] **`P1` `[API/Mapping]` `[Logic/Bug]` Xuất CSV Audit Logs bỏ qua `startDate`/`endDate` & thiếu xử lý `isError` (`AuditLogPage.tsx:174-196`, `auditApi.ts:94-99` vs `ExportAuditQueryDto`):** Cần bổ sung `startDate`/`endDate` từ backend tới UI và ngừng nuốt lỗi DB ở `audit.service.ts:148-155`.
- [ ] **`P3` `[Performance]` `[UI-Only/Hardcode]` Lãng phí query Audit Logs khi phân trang tab Archive & filter `SYSTEM_CONFIG` luôn rỗng (`AuditLogPage.tsx:65, 104-128, 373`):** Tách `page`/`limit` theo `activeTab`, đồng thời bổ sung `auditService.logAction` cho Config/Cleaners/Decks ở backend.

---

## 10. TrashPage (`dashboard/src/pages/TrashPage/TrashPage.tsx`)

- [ ] **`P1` `[Logic/Bug]` `[Missing-Feature]` Bulk restore User làm mất vĩnh viễn mật khẩu tạm; single restore chỉ hiện mật khẩu trong toast 4 giây (`TrashPage.tsx:118-138, 156-184` vs `audit.service.ts:321-371`):**
  - Backend tạo `temporaryPassword` ngẫu nhiên và không gửi email; `handleConfirmBulkAction` bỏ qua hoàn toàn response của `restoreRecord(id)`. Cần gom danh sách `{ email, temporaryPassword }` và hiển thị trong modal cố định có nút Copy (và/hoặc gửi email qua `MailService`).
- [ ] **`P2` `[API/Mapping]` `[Logic/Bug]` CSV Export bỏ qua `search`/`model`, nút `All (N)` hiện số đã lọc, nút Refresh không bắt lỗi & thiếu `isError` (`TrashPage.tsx:90, 186-194, 221, 315`):** Bổ sung filter cho `GET /audit/archives/export`, chỉ hiện tổng ở `All` khi `modelFilter === 'ALL'`, xử lý lỗi cho `refetch()` và render error banner.

---

## 11. ProfilePage, SystemConfigPage & SettingsPage

### `dashboard/src/pages/ProfilePage.tsx`
- [ ] **`P1` `[Logic/Bug]` Không thể xóa avatar, mở editor tự chèn `'🐰'` khi avatar rỗng & `<img>` thiếu `onError` fallback (`ProfilePage.tsx:68-93, 152-158`):**
  - Khởi tạo `setAvatar(user?.avatar || '')`, gửi `avatar: avatar.trim()` (backend đổi `"" → null`), thêm `onError` fallback cho ảnh avatar, và thêm loading state riêng cho từng nút revoke session (`L369`). *(Xem thêm mục 1 về `['Admin']` cache invalidation.)*

### `dashboard/src/pages/SystemConfigPage/SystemConfigPage.tsx`
- [ ] **`P2` `[Logic/Bug]` `[Missing-Feature]` Ô `rateLimit` nhảy về `1` khi xóa trắng, bật Maintenance Mode không có hộp thoại xác nhận, bỏ qua `isError` & `ALLOWED_ORIGINS` rỗng hiện ô trắng (`SystemConfigPage.tsx:40, 48-50, 120-135, 168-170, 295, 341`, `config.service.ts:40`):**
  - Lưu input `rateLimit` dạng string và validate khi blur/submit; thêm `ConfirmModal` khi bật `isMaintenanceMode`; hiển thị error banner khi `isError` (tránh admin bấm lưu đè fallback default); lọc `.filter(Boolean)` ở `config.service.ts:40`; lắng nghe event `lexi-settings-changed` cho live sync như `OverviewPage`.
- [ ] **`P3` `[UI-Only/Hardcode]` `autoBackup` và `debugMode` chỉ là metadata lưu DB, không có logic backend đọc (`SystemConfigPage.tsx:391-423`, `config.service.ts:25-26, 71-78`):** Nối vào logger level / backup job thực tế hoặc gỡ bỏ khỏi form cấu hình đang hoạt động.

### `dashboard/src/pages/SettingsPage.tsx`
- [ ] **`P3` `[A11y/UX]` `[Logic/Bug]` Nút `Save`/`Discard` luôn bật (chưa kiểm tra `isDirty`), nút ngôn ngữ thiếu `aria-pressed` & đổi ngôn ngữ API không refetch cache (`SettingsPage.tsx:47-59, 85-107, 164-171`).**

---

## 12. Tooling, Config & Tests (`dashboard/`)

- [ ] **`P2` `[Tooling]` Thiếu `"strict": true` trong `tsconfig.app.json` và `tsconfig.node.json` (`dashboard/tsconfig.app.json`, `tsconfig.node.json`):** Hiện đang tắt `strictNullChecks`, `noImplicitAny`, `strictFunctionTypes`. Cần bật `"strict": true` và vá các lỗi nullability phát sinh.
- [ ] **`P3` `[Tooling]` Dọn tài sản & cấu hình thừa, mở rộng độ phủ Vitest:**
  - Xóa các file không dùng: `dashboard/public/favicon.svg`, `public/icons.svg`, `public/logo.png`, `dashboard/tailwind.config.js` (Tailwind v4 dùng CSS `@import`), và `autoprefixer` dư thừa trong `postcss.config.js`/`package.json`.
  - Bổ sung unit/component test cho `baseQueryWithReauth` (401 mutex + token rotation), `ProtectedRoute`, `ConfirmModal`/`ReModal`, `ModerationPage`, `UserManagementPage`, `ProfilePage`.

---

## Lộ trình xử lý đề xuất
1. **Đợt 1 (`P0`):** Chặn race 401 refresh trong `dashboardApi.ts`; khóa self-reset-password & `assertNotSelf` cho `PATCH /management/users/:id`.
2. **Đợt 2 (`P1`):** Invalidate `['Admin']` ở `updateUser`/`changePassword`; sửa `ProtectedRoute` 5xx/role; chặn `toggleStatus` trên user `banned`; đồng bộ lọc loại từ; hỗ trợ `?search=` ở `ModerationPage`; modal hiển thị mật khẩu tạm khi restore ở `TrashPage`; khóa lưu khi lỗi detail ở `DeckManagementPage`; bắt lỗi `WordRelationModal`; hỗ trợ xóa trắng field optional; sửa `ConfirmModal`; và đồng bộ bộ lọc cho cả 5 nút Export CSV.
3. **Đợt 3 (`P2`–`P3`):** Sửa số cột skeleton, `Card` `py-0 gap-0`, avatar ở `AdminLayout`, `ReModal` focus trap, `EmailPreviewModal` dùng `ReModal`, error banners trên mọi trang, Maintenance confirmation, bật `"strict": true`, dọn dead config/assets và viết thêm Vitest.
