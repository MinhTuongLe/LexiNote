# LexiNote Admin Dashboard — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `dashboard/` đối chiếu trực tiếp với API quản trị tại `backend/src/dashboard/`.  
> **Ngày rà soát:** 2026-11-29  
> **Mục tiêu:** Liệt kê chi tiết các vị trí chỉ có UI (dead/placebo controls), dữ liệu hardcode/fake, lỗi logic & lệch contract API, thiếu tính năng cơ bản theo nhu cầu vận hành thực tế, lỗi UI/overflow/responsive, ngôn ngữ lẫn lộn và nợ kỹ thuật để cải thiện dần.

### Quy ước nhãn phân loại
- **Mức độ ưu tiên:** `P0` (Critical) · `P1` (High) · `P2` (Medium) · `P3` (Low)
- **Nhóm vấn đề:** `[API/Mapping]` · `[Logic/Bug]` · `[UI-Only/Hardcode]` · `[Missing-Feature]` · `[UI/Overflow]` · `[CSS/Consistency]` · `[Performance]` · `[Hardcode/i18n]` · `[A11y/UX]` · `[Tooling]`

---

## Tóm tắt nhanh các điểm nghiêm trọng nhất (`P0`)

| # | Vị trí | Vấn đề cốt lõi |
| --- | --- | --- |
| 1 | `SystemConfigPage.tsx:61-69` | Gửi thừa field `timestamp: Date.now()` vào `PATCH /config` → Backend `ValidationPipe(forbidNonWhitelisted: true)` **luôn trả về `400 Bad Request`**, chức năng lưu System Config hỏng 100%. |
| 2 | `ModerationPage.tsx:51-55` | Gọi nhầm `useGetWordsQuery` (`GET /words` — trả về toàn bộ từ đã duyệt lẫn chưa duyệt) thay vì `useGetPendingModerationWordsQuery` (`GET /moderation/pending`), và filter chất lượng chỉ chạy client-side trên 20 dòng hiện tại. |
| 3 | `ModerationPage.tsx:87-137` | **Data loss & Fake success:** Khi `rejectWordApi` lỗi, `catch` fallback sang gọi `deleteWord(id)` **xóa luôn từ của user**! Còn `approve`, `requestEdit`, `batchApprove` khi lỗi vẫn hiện `toast.success("Approved (Local)")`. |
| 4 | `WordLibraryPage/useWords.ts:87-94` | `handleBatchImport` nuốt lỗi trong `catch` và trả về `{ success: true, importedCount: count }` → luôn báo import thành công kể cả khi API chết hoặc trả lỗi 400/500. |
| 5 | `WordLibraryPage.tsx:117-126` | Sau khi thêm Word Relation, bỏ qua kết quả API trả về và chèn `id: Date.now()` (số 13 chữ số, vượt `INT4`) vào state → bấm nút `X` xóa ngay relation vừa tạo sẽ gọi `DELETE /words/relations/176...` gây lỗi 400/500. |
| 6 | `AuditLogPage.tsx:137-194` & `434-484` | Render **2 `<ReModal>` trùng lặp cùng bind `isDetailModalOpen`**, bấm `Inspect` mở chồng 2 modal lên nhau cùng lúc. |
| 7 | `authSlice.ts:21` & `dashboardApi.ts:34-37` | `JSON.parse(localStorage.getItem('admin_user') \|\| 'null')` không có `try/catch` (dễ white-screen crash nếu corrupted); không lưu/dùng `refreshToken` (401 là đá logout ngay lập tức, không reset RTK Query cache). |

---

## 1. Cấu trúc gốc `dashboard/` & Tooling

### `dashboard/package.json`
- [ ] **`P1` `[Tooling]` Xung đột peer dependency `typescript` vs `typescript-eslint`:** `typescript@~6.0.2` xung đột peer với `typescript-eslint@^8.58.0` (`npm install` dễ lỗi `ERESOLVE` nếu không dùng `--legacy-peer-deps`).
- [ ] **`P2` `[Tooling]` Dependency dư thừa / dead dependencies:**
  - `@tanstack/react-query` (`^5.97.0`) và `axios` (`^1.15.0`) không còn được dùng trong app runtime (app đã chuyển sang RTK Query `dashboardApi`, chỉ còn sót trong `OverviewPage.test.tsx:4` và dead files `services/api.ts`, `context/AuthContext.tsx`).
  - `shadcn` (`^4.2.0`) nằm trong `dependencies` thay vì `devDependencies` (CLI tool).
  - Cài trùng cả `tailwind-animate` và `tw-animate-css` (chỉ import `tw-animate-css` trong `index.css:2`).
- [ ] **`P3` `[Performance]` Tài nguyên ảnh & file rác chưa tối ưu:**
  - `dashboard/public/admin-logo.png` nặng **655 KB** và `logo.png` **520 KB** nhưng chỉ hiển thị ở kích thước `36×36px` / `64×64px` (nên nén WebP/resize < 30 KB).
  - Còn sót file rỗng 0-byte `src/App.css` và các asset mẫu Vite (`src/assets/hero.png`, `react.svg`, `vite.svg`) không được sử dụng.

---

## 2. Core App, Auth, Store & Legacy Dead Code

### `dashboard/src/App.tsx`
- [ ] **`P1` `[Logic/Bug]` `ProtectedRoute` (`L12-20`) không verify session & thiếu guard cho `/login`:**
  - Chỉ kiểm tra `!!localStorage.getItem('admin_token')`, không gọi `/auth/me` khi mount và không check `user?.role === 'ADMIN'`.
  - Route `/` (`L50`) luôn redirect về `/login` kể cả khi admin đã đăng nhập; vào `/login` khi đã có session cũng không redirect về `/dashboard`.
- [ ] **`P1` `[Logic/Bug]` Không có `ErrorBoundary` toàn cục:** Bất kỳ runtime error nào trong các trang quản trị (vd: Recharts, JSON parse) sẽ gây màn hình trắng hoàn toàn.
- [ ] **`P2` `[Performance]` Không code-splitting (`React.lazy` / `Suspense`):** Toàn bộ 11 trang + `recharts` được bundle chung vào initial JS chunk ngay cả ở màn hình `/login`.

### `dashboard/src/store/slices/authSlice.ts` & `dashboard/src/store/api/dashboardApi.ts`
- [ ] **`P0` `[Logic/Bug]` `authSlice.ts:21` parse `localStorage` không có `try/catch`:** Nếu `admin_user` trong `localStorage` bị hỏng format JSON sẽ crash ngay lúc khởi chạy app.
- [ ] **`P0` `[API/Mapping]` Thiếu cơ chế Refresh Token & Server Logout:**
  - `authSlice.ts` không lưu `refreshToken` (chỉ lưu `admin_token` và `admin_user`), `backend/src/dashboard/auth/dashboard-auth.controller.ts` cũng chưa có `POST /auth/refresh` và `POST /auth/logout`.
  - `dashboardApi.ts:34-37`: Gặp `401` lập tức `dispatch(logout())` mà không thử refresh token, đồng thời **không gọi `api.dispatch(dashboardApi.util.resetApiState())`** (dữ liệu cache nhạy cảm của admin trước có thể sót lại nếu đăng nhập lại tài khoản khác).
- [ ] **`P1` `[Hardcode/i18n]` `dashboardApi.ts:16-21` mặc định gửi header `Accept-Language: vi`:** Đọc từ `localStorage.lexi_settings` (mặc định `'vn'`), khiến backend trả về message lỗi bằng tiếng Việt trong khi giao diện Dashboard là tiếng Anh.

### `dashboard/src/services/api.ts` & `dashboard/src/context/AuthContext.tsx`
- [ ] **`P2` `[Tooling]` Dead legacy auth/API layer:** Cả 2 file không được import ở bất kỳ màn hình nào, dùng key `localStorage` khác (`token`, `user`, `refreshToken`) và baseURL khác (`http://localhost:1337/api/v1`) so với `dashboardApi.ts` (`admin_token`, `admin_user`, `.../api/v1/dashboard`). Cần xóa để tránh gây nhầm lẫn cho dev & AI agent.

### `dashboard/src/utils/errors.ts` & `dashboard/src/utils/export.ts`
- [ ] **`P1` `[Hardcode/i18n]` `errors.ts:51-64` mặc định dịch lỗi sang tiếng Việt kèm emoji dễ thương (`🐰`, `😿`):** Copy nguyên từ `frontend/`, mặc định `currentLang = 'vi'` nên các lỗi ở trang Login/Admin hiển thị tiếng Việt có icon thỏ/mèo trong giao diện Admin tiếng Anh.
- [ ] **`P2` `[Logic/Bug]` `export.ts` nhiều lỗi xuất file:**
  - `downloadTextFile` (`L34`) luôn cứng đuôi `.csv` kể cả khi truyền `mimeType = 'application/json'`.
  - `exportToCSV` (`L10, L20`) không gọi `URL.revokeObjectURL(url)` (memory leak), in literal `"null"`/`"undefined"` thay vì chuỗi rỗng, và không escape CSV formula injection (`=`, `+`, `-`, `@`).

---

## 3. Layout & Shared Components

### `dashboard/src/layout/AdminLayout.tsx`
- [ ] **`P1` `[UI-Only/Hardcode]` Quick Search (`⌘K`, `L55-65` & `L284`) không đúng như placeholder:** Placeholder ghi `"Search words, users, configs..."` nhưng chỉ xử lý prefix `user:`/`users:` và `word:`/`words:` (mọi thứ khác mặc định đẩy sang `/dashboard/words`), không tìm được configs/decks/audit/moderation. Ngoài ra trên màn hình `< md`, input bị `hidden md:block` nên bấm `⌘K` không có tác dụng.
- [ ] **`P1` `[Logic/Bug]` `handleLogout` (`L50-53`):** Không gọi `dispatch(dashboardApi.util.resetApiState())` và không thu hồi session trên backend.
- [ ] **`P2` `[A11y/UX]` Breadcrumbs (`L265-275`) không bấm được & gọi lặp hàm:** Các segment trung gian render bằng `<span>` thay vì `<Link>`, đồng thời gọi `getBreadcrumbs()` 2 lần mỗi lần render (`L267` và `L270` bên trong `.map()`).
- [ ] **`P2` `[CSS/Consistency]` Nhầm lẫn tên nút Settings (`L309`):** Tooltip ghi `"System Settings"` nhưng điều hướng tới `/dashboard/settings` (Environment Settings cục bộ), dễ nhầm với `/dashboard/config` (`System Config`).
- [ ] **`P2` `[UI/Overflow]` Scrollbar kép (`L99, L341`):** Container ngoài dùng `min-h-screen` kết hợp `<main className="flex-1 overflow-y-auto">` khiến height không bị khóa ở `h-screen`, dễ sinh cuộn thừa trên một số độ phân giải.

### `dashboard/src/components/ui/ReModal.tsx` & `ConfirmModal.tsx`
- [ ] **`P1` `[UI/Overflow]` `ReModal.tsx:50-75` không có `max-h-[90vh] overflow-y-auto`:** Khi nội dung modal dài (`UserDetailModal`, `AuditLogPage` inspector, `WordRelationModal` nhiều tag) trên màn hình nhỏ/laptop 768px, phần đầu và footer modal bị tràn ra ngoài viewport và **không thể cuộn** vì `document.body.style.overflow = 'hidden'`.
- [ ] **`P1` `[Logic/Bug]` Nested `ReModal` (`UserDetailModal` chứa `ConfirmModal`):** Đóng modal con sẽ chạy cleanup `document.body.style.overflow = 'unset'` làm mở khóa scroll nền khi modal cha vẫn mở; bấm `Escape` đóng luôn cả 2 modal cùng lúc.
- [ ] **`P2` `[A11y/UX]` Thiếu thuộc tính accessibility:** `ReModal` thiếu `role="dialog"`, `aria-modal="true"`, focus trap và nút `X` (`L58-63`) thiếu `aria-label`.

### `dashboard/src/components/ui/Tooltip.tsx`
- [ ] **`P2` `[UI/Overflow]` Tooltip bị cắt (clipped) trong bảng và card:** Render bằng `position: absolute` ngay trong DOM cha thay vì `createPortal`, nên các nút hành động nằm gần mép trên/phải bên trong `overflow-hidden` / `overflow-x-auto` (`UserManagementPage`, `WordLibraryPage`, `TrashPage`) bị cắt mất nội dung tooltip.
- [ ] **`P3` `[Performance]` Thiếu cleanup timer khi unmount (`L19-34`):** Chưa `clearTimeout(timeoutRef.current)` trong `useEffect` unmount.

### `dashboard/src/components/common/EmailPreviewModal.tsx` & `Pagination.tsx`
- [ ] **`P2` `[Hardcode/i18n]` `EmailPreviewModal.tsx` 100% hardcode tiếng Việt** (`L77-208`) giữa Dashboard tiếng Anh; `useGetMailPreviewQuery` (`L63-70`) không debounce khi gõ `fullName`/`sampleCode` (gọi API liên tục mỗi phím); `defaultRecipientEmail` không chỉnh được.
- [ ] **`P2` `[Missing-Feature]` `Pagination.tsx:9`:** Khai báo prop `limit?: number` nhưng không hề sử dụng — toàn bộ các trang bảng dữ liệu đều **thiếu bộ chọn số dòng/trang (Page Size Selector: 10/20/50/100)**.

---

## 4. Chi tiết từng trang (`dashboard/src/pages/`)

### 4.1 `pages/LoginPage.tsx`
- [ ] **`P2` `[Hardcode/i18n]` `L42`:** Fallback error message hardcode tiếng Việt `'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.'` trong trang Login tiếng Anh.
- [ ] **`P2` `[A11y/UX]` `L127-133`:** Nút ẩn/hiện mật khẩu thiếu `aria-label`.
- [ ] **`P2` `[Missing-Feature]`** Không có redirect nếu đã đăng nhập; không hỗ trợ "Forgot password" cho admin.

### 4.2 `pages/OverviewPage/` (`OverviewPage.tsx`, `useOverview.ts`, `OverviewPage.test.tsx`)
- [ ] **`P1` `[UI-Only/Hardcode]` Số liệu % tăng trưởng KPI giả / hardcode (`useOverview.ts:25, 35, 45, 55`):**
  - `Active Sessions` hardcode cứng **`-2.1%`**, `Learning Points` hardcode cứng **`+3.4%`** (backend `/analytics/summary` không hề trả 2 chỉ số này).
  - `Total Users` & `Word Count` fallback về số giả `'+12.5%'` / `'+5.2%'` khi chưa có data.
  - `OverviewPage.tsx:453`: Retention Rate fallback cứng `'85%'` thay vì `'0%'` hoặc `'—'`.
- [ ] **`P1` `[Logic/Bug]` `handleRefreshHealth` (`L56-64`) & `handleScan` (`L66-81`) luôn báo thành công kể cả khi API lỗi:** RTK Query `refetch()` không throw exception trừ khi gọi `.unwrap()` → nếu server chết, `System Scan` vẫn hiện `toast.success('System Scan Complete: API healthy. 0 users...')`!
- [ ] **`P1` `[Logic/Bug]` Lệch nghĩa & lệch dữ liệu giữa UI và Backend (`analytics.service.ts`):**
  - Card **"Activity Stream"** (`L329`) thực tế backend `analytics.service.ts:326-346` **chỉ query 5 user đăng ký gần nhất**, không hề có hoạt động học từ/moderation/admin log dù empty state ghi `"No recent learning activity."`! (Đồng thời `OverviewPage.tsx:335` phải ép kiểu `as { message?, time?, sub? }[]` vì interface `ActivityItem` ở `analyticsApi.ts:60-65` khai báo sai field `{ description, createdAt }`).
  - KPI **"Learning Points"** (`useOverview.ts:53`) đang hiển thị `stats.totalReviews`, nhưng backend (`analytics.service.ts:31`) trả về `prisma.review.count()` (số bản ghi từ đã ôn, không phải tổng điểm/lượt ôn).
  - `OverviewPage.tsx:34`: Gọi trùng `useGetSummaryQuery()` trực tiếp trong component dù `useOverview()` đã gọi hook này rồi.
- [ ] **`P1` `[UI-Only/Hardcode]` KPI cards có `cursor-pointer` (`L142`) nhưng không có `onClick`:** Tạo cảm giác bấm được để drill-down sang Users/Words/Sessions nhưng bấm không có phản hồi.
- [ ] **`P1` `[A11y/UX]` Nút `Reset SRS` trong bảng Hardest Words (`L526`) không có modal xác nhận:** Xóa tiến độ SRS của người dùng chỉ bằng 1 click trực tiếp.
- [ ] **`P2` `[Missing-Feature]` Biểu đồ bỏ phí dữ liệu backend đã trả về:**
  - Backend `/analytics/traffic` đã hỗ trợ custom date range (`startDate`, `endDate`) và trả về thêm `activeUsers`, `reviewsCount` — nhưng UI chỉ cho chọn `7d/30d/90d/1y` và chỉ vẽ `New Words` + `New Users`. Chưa có empty state khi chart rỗng.
- [ ] **`P2` `[Tooling]` `OverviewPage.test.tsx:4, 37-50`:** Test vẫn wrap bằng `QueryClientProvider` của `@tanstack/react-query` đã bỏ dùng.

### 4.3 `pages/UserManagementPage/` (`UserManagementPage.tsx`, `useUsers.ts`, `UserDetailModal.tsx`, `UserFormModal.tsx`, `BanUserModal.tsx`)
- [ ] **`P0/P1` `[Logic/Bug]` `useUsers.ts:65-67` không `return`/`unwrap` promise ở `handleToggleStatus`:** Khi bấm đổi trạng thái Active/Inactive ở `UserManagementPage.tsx:413-416`, `await handleToggleStatus(user.id)` luôn resolve ngay lập tức → luôn báo `toast.success('Status Updated')` ngay cả khi API thất bại!
- [ ] **`P1` `[Logic/Bug]` Các lỗi state & filter cơ bản trong `useUsers.ts`:**
  - Đổi filter trạng thái (`setStatus`, `UserManagementPage.tsx:310`) **không reset `page` về `1`** → đang ở trang 5 chuyển sang `INACTIVE` sẽ thấy bảng rỗng dù có dữ liệu ở trang 1.
  - Search input (`L43-47`) **không debounce** → spam `GET /management/users` theo từng ký tự gõ.
  - `search` chỉ đọc `window.location.search` 1 lần lúc mount (`L39`) → nếu đang đứng sẵn tại `/dashboard/users` mà dùng thanh Quick Search trên header (`user:abc`), danh sách không tự cập nhật theo URL params.
- [ ] **`P1` `[Logic/Bug]` Modal tự đóng & mất dữ liệu khi submit lỗi:**
  - `UserFormModal.tsx:55` và `BanUserModal.tsx:40` gọi `onClose()` vô điều kiện ngay sau `await onSubmit(...)`, trong khi handler ở `UserManagementPage.tsx:106-162` đã `catch` lỗi mà không re-throw → tạo user bị trùng email hoặc lỗi validate thì modal vẫn tự đóng và xóa sạch nội dung admin vừa nhập.
  - Nút submit nằm ngoài `<form>` (`UserFormModal.tsx:73`, `BanUserModal.tsx:57`) bỏ qua HTML5 email validation.
  - Mọi block `catch` (`L116, 130, 144, 172`) đều bỏ qua chi tiết lỗi backend (không dùng `getErrorMessage(err)`).
- [ ] **`P1` `[Logic/Bug]` Thiếu cơ chế tự bảo vệ tài khoản Admin (Self-Lockout):** Không chặn admin tự Ban, tự Deactivate, tự Demote xuống `MEMBER` hoặc tự Delete chính tài khoản đang đăng nhập (cả ở Frontend lẫn Backend `management.service.ts`).
- [ ] **`P1` `[Missing-Feature]` Thiếu nhiều tính năng quản lý user cơ bản theo thực tế:**
  - **Không sửa được Email** khi Edit user (`UserFormModal.tsx:93-138` ẩn ô Email khi `isEditing`, dù backend `PATCH /management/users/:id` và `usersApi.updateUser` đã hỗ trợ).
  - **Thiếu bộ lọc theo Role (`ADMIN` / `MEMBER`), theo trạng thái `BANNED` riêng biệt, theo `Verified / Unverified`**, thiếu **sắp xếp cột (Sort)** (ngày tham gia, số từ, tên), thiếu **Page Size selector**, thiếu **Bulk Actions** (chọn nhiều user để ban/verify/delete).
  - Backend `GET /management/users/export` hỗ trợ filter `role`, nhưng `usersApi.ts:181` chưa truyền.
- [ ] **`P1` `[UI/Overflow]` & `[Logic/Bug]` trong `UserDetailModal.tsx`:**
  - `L198`: Render `{user.avatar || ...}` dạng text thô — nếu avatar là URL ảnh (`https://...`) sẽ in thẳng chuỗi URL tràn khỏi khung tròn (ngược lại với `ProfilePage.tsx:64`!).
  - `L74`: `activeTab` không reset về `'overview'` khi chuyển sang xem user khác.
  - `L437`: Nút **`Force Logout All Devices`** thu hồi toàn bộ phiên đăng nhập ngay lập tức mà **không có ConfirmModal**.
  - `L184` (backend `management.service.ts`): `getUserDetails` load **toàn bộ** `words` + `reviews` + `relations` của user không giới hạn/phân trang → user có vài nghìn từ sẽ gây chậm/treo modal.
- [ ] **`P2` `[Hardcode/i18n]` Lẫn lộn tiếng Việt và tiếng Anh:** Modal & toast Reset Password (`UserManagementPage.tsx:82-87, 557-559`) và Reset SRS (`UserDetailModal.tsx:142-162, 493-507`) hardcode tiếng Việt trong khi phần còn lại là tiếng Anh. Nút `Preview Email` (`L219`) hardcode dữ liệu mẫu `'Nguyễn Văn A'`.

### 4.4 `pages/WordLibraryPage/` (`WordLibraryPage.tsx`, `useWords.ts`, `WordFormModal.tsx`, `WordImportModal.tsx`, `WordRelationModal.tsx`, `TransferOwnershipModal.tsx`)
- [ ] **`P0` `[Logic/Bug]` `useWords.ts:87-94` nuốt lỗi & giả mạo kết quả thành công khi Batch Import thất bại:** `catch` trả về `{ success: true, importedCount: count }` khiến UI luôn hiện `toast.success` dù API lỗi. Đồng thời `WordLibraryPage.tsx:187` dùng `res?.importedCount || 1` (nếu tất cả từ đều trùng và `importedCount === 0` vẫn báo `"Imported 1 lexical entries"` và không hiện `skippedCount`).
- [ ] **`P0` `[Logic/Bug]` `WordLibraryPage.tsx:117-126` tạo Relation với ID giả `Date.now()`:** Không lấy `id` thật từ response của `handleAddRelation` mà gán `id: Date.now()` vào `editingWord.relations` → bấm xóa relation vừa thêm ngay trong modal sẽ gọi `DELETE /words/relations/<13-digit-timestamp>` và lỗi 400/500.
- [ ] **`P1` `[Logic/Bug]` Filter, URL sync & Loading state bị thiếu/lệch:**
  - `useWords.ts:105`: Đổi Lexical Category (`setType`) **không reset `page` về `1`**.
  - `useWords.ts:19`: Chỉ đọc `?search=` lúc mount, không đồng bộ khi dùng topbar Quick Search lúc đang ở sẵn `/dashboard/words`.
  - `useWords.ts:25-30`: Ô search **không debounce**; `handleOwnerChange` (`L56`) gọi `setSearchParams({ ownerId })` làm mất param `search` đang có.
  - `WordLibraryPage.tsx:277-281`: Không truyền `isImporting` vào prop `isLoading` của `WordImportModal`.
  - `WordFormModal.tsx:46`, `WordImportModal.tsx:25`, `TransferOwnershipModal.tsx:41`: Tự đóng modal ngay cả khi mutation thất bại (vì handler cha `catch` không re-throw) và nuốt lỗi chi tiết (vd: `409 Conflict` khi transfer sang user đã có cùng từ).
  - `WordLibraryPage.tsx:339`: Placeholder nói tìm theo `"keyword, definition, or example"`, nhưng backend `words.service.ts:31-34` **không search theo `example`**.
- [ ] **`P1` `[A11y/UX]` Nút hành động trên thẻ từ (`WordLibraryPage.tsx:388`) ẩn hoàn toàn bằng `opacity-0 group-hover:opacity-100`:** Không thể thấy hoặc thao tác trên thiết bị cảm ứng (mobile/tablet) và bàn phím (thiếu `focus-within:opacity-100`).
- [ ] **`P1` `[Missing-Feature]` Thiếu chức năng quản trị từ vựng thiết yếu:**
  - **Không sửa được `type` (từ loại) và `word` (chính tả)** trong `WordFormModal.tsx` (dù `UpdateDashboardWordDto` đã hỗ trợ `type`).
  - **Không có chức năng thêm 1 từ đầy đủ** (word + meaningVi + type + phonetic + example + chọn owner). Còn `WordImportModal` chỉ nhận chuỗi từ cách nhau bằng dấu phẩy → toàn bộ từ import ra đều có `meaningVi: ''`, gán vào tài khoản admin và đẩy vào trạng thái `PENDING`; `autoEnrich` trên backend (`words.service.ts:225`) chỉ log audit chứ không enrich dữ liệu thật!
  - **`TransferOwnershipModal.tsx:75-84`** bắt admin tự nhớ và gõ **User ID dạng số** (`e.g. 12`) thay vì ô tìm kiếm chọn User theo email/tên.
  - **Không hiển thị / không lọc được `moderationStatus`** (`APPROVED / PENDING / REJECTED / NEEDS_EDIT`) trên Word Library.
  - **Không có nút nghe phát âm (`audioUrl`)** dù có field lưu & chỉnh sửa `audioUrl`.
  - **Không hỗ trợ Bulk Select / Bulk Delete / Bulk Reset SRS** và chưa tận dụng export định dạng `JSON` mà backend `GET /words/export?format=json` đã hỗ trợ.

### 4.5 `pages/DeckManagementPage/` (`DeckManagementPage.tsx`, `deckUtils.ts`)
- [ ] **`P1` `[API/Mapping]` & `[Missing-Feature]` Thiếu hoàn toàn chức năng Xem chi tiết & Chỉnh sửa Curated Deck:**
  - Backend `DeckAdminController` **đã có sẵn `GET /decks/:id` và `PATCH /decks/:id`**, nhưng `decksApi.ts` và `DeckManagementPage.tsx` chỉ làm `Create` và `Delete`!
  - Admin **không thể bấm vào Deck để xem danh sách từ bên trong**, và **không thể sửa** tiêu đề/mô tả/danh sách từ (muốn sửa 1 lỗi chính tả phải xóa toàn bộ deck tạo lại!).
- [ ] **`P1` `[API/Mapping]` & `[Missing-Feature]` Thiếu Search & Filter theo Category/Level:** Backend `GET /decks/curated` đã hỗ trợ `?category=&search=`, nhưng `DeckManagementPage.tsx:14` gọi `useGetAdminDecksQuery()` không có param và không có thanh tìm kiếm/lọc.
- [ ] **`P1` `[Missing-Feature]` Form tạo Deck quá sơ sài:**
  - Không hỗ trợ `coverImage`, `phonetic`, `example`, `audioUrl` (dù DTO & interface `AdminDeckWord` đều hỗ trợ).
  - `deckUtils.ts:parseDeckWords` lặng lẽ bỏ qua các dòng sai định dạng `|` mà không cảnh báo/preview số dòng hợp lệ vs lỗi trước khi submit.
- [ ] **`P2` `[CSS/Consistency]`** Dùng `window.confirm('Delete this curated deck?')` (`L43`) thay vì `<ConfirmModal />`; loading state chỉ là text `<p>Loading curated decks...</p>` (`L105`) thay vì Skeleton; không hiển thị lỗi chi tiết từ API.

### 4.6 `pages/ModerationPage/` (`ModerationPage.tsx`, `RejectModerationModal.tsx`, `RequestEditModal.tsx`)
- [ ] **`P0` `[API/Mapping]` Gọi sai endpoint dữ liệu (`L22, L51-55`):** Dùng `useGetWordsQuery` (`GET /words`) thay vì `useGetPendingModerationWordsQuery` (`GET /moderation/pending`). Hệ quả:
  - Hàng đợi kiểm duyệt hiển thị lẫn lộn cả từ đã `APPROVED` / `REJECTED`; duyệt xong từ vẫn nằm nguyên trong hàng đợi!
  - Filter `MISSING_EXAMPLE` và `SHORT_MEANING` chỉ chạy client-side trên 20 phần tử của trang hiện tại → báo `"Moderation Queue Clear!"` giả nếu trang hiện tại không có từ lỗi dù các trang khác còn rất nhiều.
  - `Export Queue` (`L139-154`) chỉ xuất tối đa 20 dòng đang hiển thị ở client và tự gán cứng `ModerationStatus: w.moderationStatus || 'PENDING'`.
- [ ] **`P0` `[Logic/Bug]` Catch block nguy hiểm gây MẤT DỮ LIỆU & BÁO THÀNH CÔNG GIẢ (`L87-137`):**
  - `handleRejectConfirm` (`L104-109`): Khi `POST /moderation/:id/reject` lỗi, fallback gọi **`deleteWord(rejectingWord.id)` xóa luôn từ**!
  - `handleApprove` (`L92-94`), `handleRequestEditConfirm` (`L119-123`), `handleBulkApprove` (`L133-136`): Khi API lỗi vẫn hiện toast thành công (`"Approved (Local)"`, `"Revision Logged"`, `"Batch Approved (Local)"`) dù DB không đổi!
- [ ] **`P1` `[Logic/Bug]` Nút `"Save & Approve"` (`L199`) không hề Approve:** `handleConfirmEdit` (`L156-166`) chỉ gọi `updateWord` cho riêng `meaningVi`, không gọi `approveWordApi`, và không cho sửa `example`/`phonetic` dù lý do gắn cờ phổ biến nhất là `MISSING_EXAMPLE`!
- [ ] **`P1` `[Logic/Bug]` Lỗi phân trang & chọn hàng loạt:**
  - Gõ `search` (`L238`) không debounce và **không reset `page` về `1`**.
  - Đổi `qualityFilter` (`L247, 255, 263`) không xóa `selectedWordIds` → bấm `Approve (N)` có thể duyệt nhầm cả các từ đang bị ẩn bởi filter.
  - Không truyền `isLoading` vào `RejectModerationModal` / `RequestEditModal`, và cả 2 modal đều đóng vô điều kiện khi lỗi.
- [ ] **`P1` `[Missing-Feature]` Thiếu tab/filter theo trạng thái kiểm duyệt (`PENDING`, `NEEDS_EDIT`, `REJECTED`):** Hiện cả UI lẫn `moderation.service.ts:24` chỉ lấy `PENDING`, admin không có cách nào theo dõi các từ đã yêu cầu sửa (`NEEDS_EDIT`) hoặc đã từ chối (`REJECTED`) cùng `rejectReason`. Thiếu Bulk Reject và dùng inline pagination (`L414-440`) thay vì `<Pagination />`.

### 4.7 `pages/AuditLogPage/AuditLogPage.tsx`
- [ ] **`P0` `[UI/Overflow]` Render trùng 2 `<ReModal>` cùng lúc (`L137-194` và `L434-484`):** Cả 2 modal đều đọc `isOpen={isDetailModalOpen}` và `selectedLog` → bấm `Inspect` mở chồng 2 modal khác nhau lên nhau.
- [ ] **`P1` `[API/Mapping]` Dropdown bộ lọc hardcode & thiếu quá nửa action thực tế (`L235-260`):**
  - `actionFilter` chỉ có 7 giá trị, thiếu toàn bộ: `USER_CREATE`, `USER_BAN`, `USER_UNBAN`, `USER_UPDATE`, `USER_UPDATE_ROLE`, `USER_RESET_PASSWORD`, `USER_RESET_SRS`, `WORD_IMPORT`, `WORD_TRANSFER_OWNERSHIP`, `WORD_RESET_SRS`, `WORD_RELATION_CREATE`, `WORD_RELATION_DELETE`, `WORD_APPROVE`, `WORD_BATCH_APPROVE`, `WORD_MODERATION_REJECT`, `WORD_MODERATION_REQUEST_EDIT`, `ARCHIVE_RESTORE`, `ARCHIVE_PERMANENT_DELETE`.
  - `targetFilter` thiếu `WORD_RELATION`, `ARCHIVE`, và không khớp case với backend (`words.service.ts:146` ghi `'Word'`, `management.service.ts:307` ghi `'User'` trong khi chỗ khác ghi `'WORD'`/`'USER'`).
- [ ] **`P1` `[Logic/Bug]` Hầu hết bản ghi Audit Log thiếu danh tính Admin & IP thật (phía Backend):** Trong `management.service.ts`, `words.service.ts`, `moderation.service.ts`, `audit.service.ts`, phần lớn lời gọi `auditService.logAction(...)` không truyền `actorId`, `actorEmail`, `ipAddress` (chỉ `resetUserSrs` & `resetWordSrs` có truyền!) → bảng Audit hầu hết hiện `Actor #System` và `127.0.0.1`.
- [ ] **`P2` `[Logic/Bug]` & `[Missing-Feature]`:**
  - Tab `Archived Records ({archiveMeta.total})` (`L216`) luôn hiện `(0)` cho tới khi click vào tab vì query bị `skip: activeTab !== 'archive'`.
  - `Refresh Logs` (`L124-128`) bắn toast `"Logs Refreshed"` ngay trước khi refetch hoàn tất (kể cả khi lỗi).
  - Thiếu **Date Range filter**, thiếu **debounce** ô search (`L229`), trùng lặp chức năng với `TrashPage` (tab `Archived Records` chỉ xem JSON, không có search/filter/restore), và dùng inline pagination (`L323-349`) thay vì `<Pagination />`.

### 4.8 `pages/TrashPage/TrashPage.tsx`
- [ ] **`P1` `[Missing-Feature]` Thiếu tính năng vận hành tối thiểu cho thùng rác:**
  - **Không có Search và không có Filter theo Model (`Word` / `User`)** (cả UI lẫn backend `GET /audit/archives`).
  - **Không có Bulk Restore / Bulk Permanent Delete / Empty Trash**.
  - **Không có nút Export CSV** dù `auditApi.ts` đã định nghĩa sẵn `useLazyExportArchiveLogsQuery`.
- [ ] **`P1` `[Logic/Bug]` Rủi ro khi Restore (phía Backend `audit.service.ts:189-241` + UI):**
  - Nếu `fromModel` không phải `'Word'` hoặc `'User'`, backend không khôi phục gì nhưng **vẫn xóa bản ghi khỏi bảng `archive`** (`L228`) → mất dữ liệu vĩnh viễn!
  - Khôi phục `Word` làm mất `phonetic`, `audioUrl`; khôi phục `User` tạo mật khẩu ngẫu nhiên nhưng không gửi email/hiển thị cho admin và ép `isEmailVerified: false`.
  - UI `TrashPage.tsx:58, 75` nuốt lỗi chi tiết (trùng email/từ hoặc owner đã bị xóa) và không có `ConfirmModal` cho thao tác Restore (`L235`); state `isRestoring`/`isDeleting` khóa toàn bộ bảng thay vì chỉ dòng đang xử lý.
- [ ] **`P2` `[A11y/UX]` `L244-252`:** Nút xóa vĩnh viễn (icon thùng rác) thiếu `aria-label`; `L194` hiển thị raw JSON `{"id":5}` nếu fallback sang `originalRecordId`.

### 4.9 `pages/SystemConfigPage/SystemConfigPage.tsx`
- [ ] **`P0` `[API/Mapping]` `handleApply` (`L61-69`) LUÔN LỖI `400 Bad Request`:** Gửi thừa `timestamp: Date.now()` vào body `PATCH /config` trong khi `UpdateConfigDto` không khai báo `timestamp` và global `ValidationPipe` bật `forbidNonWhitelisted: true`.
- [ ] **`P0` `[UI-Only/Hardcode]` Hàng loạt control chỉ có giao diện hoặc không hoạt động thực tế:**
  - Nút **`Rotate`** cạnh `Primary JWT Secret` (`L189-191`): Không có `onClick` handler (chết 100%).
  - Ô **`CORS Origin Matrix`** (`L149-152`): `<Input defaultValue={...} />` không bind state, không gửi lên backend — sửa xong bấm Apply là mất sạch.
  - Ô **`Environment Profile`** (`L156-160`): Hardcode `"production-main-01"` thay vì đọc `config?.infrastructure?.environment`.
  - Header **`Runtime`** (`L108`): Đọc nhầm `config?.environment?.platform` & `config?.environment?.version` (backend trả `config.infrastructure.version` và `health.data.platform` / `health.data.nodeVersion`) và hardcode `Status: Operational` ngay cả khi DB `Disrupted`.
  - Công tắc **`Automated Daily Backup`** (`L273`) và **`Debug Verbosity`** (`L289`): Lưu xuống DB nhưng **không được đọc ở bất kỳ đâu trong toàn bộ backend** (no-op switches).
  - **`Rate Limit Ceiling`** (`L204`) ghi đơn vị **`REQ/S`** nhưng backend `app.module.ts:67` áp dụng theo **phút (`ttl: 60000` = `REQ/MIN`)**; đồng thời cả `rateLimit` và `corsEnabled` chỉ được đọc 1 lần khi server boot (`app.module.ts:67`, `main.ts:58`) — đổi trên UI không có tác dụng cho đến khi restart server (cần hiển thị cảnh báo "Requires server restart" hoặc hỗ trợ dynamic reload).
- [ ] **`P1` `[A11y/UX]` & `[Logic/Bug]`:**
  - `confirmReset` (`L49-57`) chỉ reset state cục bộ mà không lưu xuống server và không hiển thị banner "Unsaved changes".
  - 2 nút hủy dữ liệu **`Purge expired tokens`** và **`Clean orphaned records`** (`L324-325`) chạy ngay khi click, thiếu `ConfirmModal` và thiếu loading/disabled state.
  - `Maintenance mode` & `Registration open` (`L238, L245`) dùng `<input type="checkbox">` thô trong khi các công tắc khác dùng toggle switch → không đồng nhất UI.
  - `handleApply` không disable nút khi đang lưu (thiếu `isLoading` từ `useUpdateConfigMutation`).

### 4.10 `pages/ProfilePage.tsx`
- [ ] **`P1` `[UI/Overflow]` Avatar hiển thị ảnh vỡ (`L63-68`):** Render `<img src={user.avatar} />` cho mọi `user.avatar` truthy — trong khi avatar mặc định của LexiNote là emoji (`'🐰'`, `'🦊'`, ...) → tạo broken image `404`!
- [ ] **`P1` `[Logic/Bug]` Dữ liệu profile cũ & lỗi xử lý cập nhật:**
  - Không gọi `useGetMeQuery()` để đồng bộ thông tin mới nhất từ server, chỉ dựa vào `localStorage.admin_user` lúc đăng nhập.
  - `L41` đọc trực tiếp `localStorage.getItem('admin_token')` thay vì lấy từ Redux store; `L44` nuốt lỗi chi tiết (vd: trùng email).
- [ ] **`P1` `[Missing-Feature]` Thiếu tính năng hồ sơ Admin cơ bản:** Không có **Đổi mật khẩu (Change Password)**, không có **Quản lý phiên đăng nhập cá nhân (Active Sessions / Logout other devices)**, không có **chọn/cập nhật Avatar**.

### 4.11 `pages/SettingsPage.tsx`
- [ ] **`P1` `[UI-Only/Hardcode]` Toàn bộ trang Settings gần như là UI giả (Placebo):**
  - **Localization (`VN` / `EN`) (`L83-105`):** Dashboard không cài `i18next` — chuyển sang `VN` không đổi bất kỳ chữ nào trên giao diện (chỉ đổi header `Accept-Language` và bảng lỗi `errors.ts`), trong khi mặc định lại là `'VN'` (`L20`)!
  - **Cả 3 công tắc `Interface Dynamics` (`L120-147`) hoàn toàn vô tác dụng:** `High Density Layout` (`density`), `Real-time Live Sync` (`sync`), `GPU Acceleration` (`acceleration`) chỉ ghi vào `localStorage.lexi_settings` và **không được đọc ở bất kỳ file nào khác trong toàn bộ `dashboard/`** (`OverviewPage` vẫn poll cứng 15s, `SystemConfigPage` vẫn poll cứng 30s).

---

## 5. Lộ trình khắc phục đề xuất

### Giai đoạn 1 — Khắc phục ngay (`P0`: Chặn hỏng tính năng & mất dữ liệu)
1. **`SystemConfigPage.tsx`:** Xóa `timestamp: Date.now()` khỏi payload `updateConfig` để `PATCH /config` hoạt động trở lại; gắn `isLoading` cho nút Apply.
2. **`ModerationPage.tsx`:** Chuyển sang `useGetPendingModerationWordsQuery` với filter server-side (`reason`, `search`, `page`); **gỡ bỏ ngay** fallback `deleteWord` trong `handleRejectConfirm` và tất cả fake success toast trong `catch`.
3. **`WordLibraryPage/useWords.ts` & `WordLibraryPage.tsx`:** Bỏ `catch` trả fake success trong `handleBatchImport`; dùng `id` thật từ API response khi thêm relation thay cho `Date.now()`.
4. **`AuditLogPage.tsx`:** Xóa `<ReModal>` bị trùng lặp (`L137-194` hoặc `L434-484`).
5. **`authSlice.ts` & `dashboardApi.ts`:** Bọc `try/catch` khi parse `localStorage`, gọi `resetApiState()` khi logout, bổ sung luồng Refresh Token cho Dashboard Auth.

### Giai đoạn 2 — Chuẩn hóa Logic, API Mapping & Tính năng cơ bản (`P1`)
1. **Dọn toàn bộ UI giả / hardcode:**
   - `SystemConfigPage.tsx`: Gỡ hoặc wire thật nút `Rotate` JWT, `CORS Origin Matrix`, sửa đơn vị `REQ/MIN`, đọc đúng `infrastructure`/`health`, gắn nhãn "Restart required" hoặc gỡ/wire `autoBackup`/`debugMode`, thêm `ConfirmModal` cho 2 nút Cleaner.
   - `SettingsPage.tsx`: Wire thật `sync` (bật/tắt polling), `density` (table padding) hoặc gỡ bỏ các tùy chọn chưa triển khai; đồng nhất ngôn ngữ mặc định EN (hoặc tích hợp i18n thật).
   - `OverviewPage` & `useOverview.ts`: Bỏ `%` fake (`-2.1%`, `+3.4%`), sửa `refetch().unwrap()`, thêm confirm cho `Reset SRS`, bổ sung click drill-down trên KPI cards và sửa `Activity Stream` backend để trả hoạt động thật.
2. **Hoàn thiện CRUD & Quản trị thực tế:**
   - `DeckManagementPage`: Bổ sung `GET /decks/:id` (xem chi tiết từ), `PATCH /decks/:id` (chỉnh sửa deck), thanh Search + Category filter, `ConfirmModal` thay `window.confirm`, preview dòng lỗi khi parse từ.
   - `UserManagementPage`: Sửa `handleToggleStatus` return `.unwrap()`, chặn tự ban/xóa chính mình, reset `page=1` khi đổi filter, debounce search, giữ modal mở khi submit lỗi, cho phép sửa email, thêm filter Role/Verified/Banned + Sort + Page Size + Bulk Actions.
   - `WordLibraryPage`: Cho phép sửa `type` & tạo 1 từ đầy đủ, thay input User ID bằng User Picker trong `TransferOwnershipModal`, hiện/lọc `moderationStatus`, thêm nút phát audio, fix action button ẩn trên mobile (`opacity-0`).
   - `AuditLogPage` & `TrashPage`: Đồng bộ `actorId`/`actorEmail`/`ipAddress` trên backend, mở rộng bộ lọc Action/Target (hoặc lấy động), thêm Search/Model Filter/Bulk Restore/Export ở `TrashPage`, fix `restoreArchiveRecord` trên backend.
   - `ProfilePage`: Fix render emoji avatar, fetch `useGetMeQuery`, thêm Change Password & Active Sessions cá nhân.
3. **Sửa lỗi Overflow Modal:** Thêm `max-h-[90vh] overflow-y-auto` vào `ReModal.tsx` và xử lý nested modal.

### Giai đoạn 3 — Đồng nhất UI/i18n, Hiệu năng & Dọn nợ kỹ thuật (`P2`–`P3`)
1. Thống nhất 100% ngôn ngữ (loại bỏ các chuỗi tiếng Việt rải rác trong `LoginPage`, `UserManagementPage`, `UserDetailModal`, `EmailPreviewModal`, `utils/errors.ts` hoặc tích hợp `react-i18next` đồng bộ).
2. Xóa dead code (`services/api.ts`, `context/AuthContext.tsx`, `App.css`, asset Vite mẫu) và gỡ dependency không dùng (`@tanstack/react-query`, `axios`, `tailwind-animate`).
3. Thêm `ErrorBoundary`, `React.lazy` route splitting, Portal cho `Tooltip`, thống nhất dùng `<Pagination />` chung cho mọi bảng và nén `admin-logo.png`.
