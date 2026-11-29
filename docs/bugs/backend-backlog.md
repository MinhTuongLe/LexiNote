# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Kiểm tra nền tảng:** `npm --prefix backend run build` (`nest build`) & `npm --prefix backend test` (**19/19 suites, 36 tests**) đều PASS; tuy nhiên `npx eslint "src/**/*.ts"` báo **35 lỗi** formatting (và `npm run lint` tự ghi đè file qua `--fix`), nhiều spec quan trọng chỉ test `toBeDefined()`, còn `test/app.e2e-spec.ts` đang bị hỏng.

### Tổng quan mức độ ưu tiên
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **6** | `toCsv()` bọc 3 lớp ngoặc kép (`"""id"""`) làm hỏng toàn bộ 5 API CSV export + hổng CSV formula injection; Refresh Token dùng chung `JWT_SECRET` và bị chấp nhận như Access Token 7 ngày; `bcryptjs` cắt 72 byte làm hỏng hoàn toàn Refresh Token Rotation & phát hiện đánh cắp token; thiếu `onDelete: Cascade` làm `deleteUser()` & `deleteWord()` luôn lỗi FK `P2003` (500) + rác `archive`; `deactivateAccount()` quên đặt `isActive: false` nên JWT sống thêm 24h. |
| **`P1` (High)** | **23** | Bypass Maintenance Mode bằng query `?/v1/dashboard` + chạy `UPSERT` DB mỗi request; HTML injection trên 9/10 template email; `fs.appendFileSync('error.log')` đồng bộ mỗi lỗi; `I18nResponseInterceptor` biến `Date`/`Buffer` thành `{}`; `getUserSessions()` lộ `hashedToken`; `cleanOrphanedRecords()` race xóa nhầm dữ liệu mới; `correctCount` trộn lẫn SM-2 streak & tổng đúng trọn đời; lệch timezone UTC vs local; `UpdateSettingsDto.wordTypes` không validate gây crash 500; lộ user bị ban/xóa ở JWT/verifyEmail/leaderboard; thiếu tạo `Review` khi admin tạo/import/restore từ; chưa map `P2002`/`P2025` toàn cục; migration chưa đủ từ đầu & `build:prod` dùng `db push`. |
| **`P2` (Medium)** | **30** | Swagger mở ở production; `RolesGuard` crash 500 nếu thiếu `req.user`; `MailService` báo `true` khi Brevo lỗi + thiếu timeout; `rateLimit`/`corsEnabled` chỉ đọc lúc boot; thiếu index DB trên nhiều cột hot; `PrismaService.pool` không reset sau `onModuleDestroy`; `WordQueryDto` đặt `'all'` nhầm sang `page`; `ai-extract` hardcode 4 từ & thiếu `@MaxLength`; N+1 / query không giới hạn RAM ở export & stats; `DeckAdminController` thiếu auth guard trên route GET/import; `AnalyticsService` cộng dồn lịch sử review vào ngày cuối; ESLint tắt toàn bộ rule unsafe-any & 35 lỗi lint. |
| **`P3` (Low)** | **5** | `crypto.randomInt(100000, 999999)` loại trừ số `999999`; metadata `jwtExpires`/`version` hardcode cũ + `checkDbHealth()` thừa; file `error.log`, `scratch/wipe-all.js`, `check_db.ts`, `MetaService` thừa, lockfile kép & sai nhóm `dependencies`/`devDependencies`. |

### Quy ước nhãn phân loại
`[Security]` · `[Data-Integrity]` · `[Logic/Bug]` · `[API/Mapping]` · `[Performance]` · `[Error-Handling]` · `[Missing-Feature]` · `[No-Op]` · `[Tooling]`

---

## 1. Cấu hình toàn cục & Common (`backend/src/main.ts`, `app.module.ts`, `common/`)

- [ ] **`P0` `[Logic/Bug]` `[Security]` `toCsv()` bọc 3 lớp dấu ngoặc kép trên mọi chuỗi + thiếu chống CSV Formula Injection (`common/export/csv.util.ts:15-31`):**
  - Nhánh `else` (`L27`) chạy `JSON.stringify(value)` cho cả `string` → `"id"` thành `'"id"'`, rồi dòng 30 nhân đôi ngoặc kép thành `'"""id"""'`, làm hỏng dữ liệu của **toàn bộ 5 API export CSV**. Đồng thời không trung hòa các ô bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r`.
  - **Fix:** Dùng `String(value)` cho kiểu nguyên thủy (`string | number | boolean`), chỉ `JSON.stringify` cho object, và chèn tiền tố `'` trước ký tự công thức Excel.
- [ ] **`P1` `[Security]` Bypass Maintenance Mode qua query string `?/v1/dashboard` (`common/guards/system-maintenance.guard.ts:17-34`):**
  - `url.includes('/v1/dashboard')` kiểm tra trên cả query string → gọi `POST /api/v1/client/words?/v1/dashboard` qua mặt bảo trì hoàn toàn; ngoài ra catch block (`L30-34`) fail-open nuốt mọi lỗi khác.
  - **Fix:** Tách pathname (`url.split('?')[0]`) và kiểm tra `pathname === '/api/v1/dashboard' || pathname.startsWith('/api/v1/dashboard/')`.
- [ ] **`P1` `[Performance]` `SystemMaintenanceGuard` chạy PostgreSQL `UPSERT` trên từng request client (`system-maintenance.guard.ts:24`, `config.service.ts:90-96, 133-139`):**
  - Mỗi HTTP request client đều gọi `prisma.systemConfig.upsert` vào dòng `id=1` không có cache.
  - **Fix:** Thêm in-memory TTL cache (5–15 giây) và xóa cache ngay trong `DashboardConfigService.updateConfig()`.
- [ ] **`P1` `[Security]` HTML injection ở 9/10 template email giao dịch (`common/mail/mail.templates.ts:73,101,128,155,160-161,178,220,238,263,282`):**
  - `escapeHtml()` (`L322-328`) mới chỉ dùng ở template moderation; 9 template còn lại nội suy trực tiếp `fullName`, `email`, `rawPassword`, `newDefaultPassword` vào HTML (gây phishing email & XSS trên `mail-preview`).
- [ ] **`P1` `[Error-Handling]` `[Performance]` Ghi file đồng bộ `fs.appendFileSync('error.log')` trên mọi exception + chưa map lỗi Prisma (`common/filters/i18n-exception.filter.ts:12-60`):**
  - Chặn event loop trên mọi lỗi kể cả 400/401/404/429, phình đĩa không giới hạn (file `backend/error.log` 690 dòng đã lỡ commit vào git), và không map `P2002` (409) / `P2025` (404) / `P2003` (400/409).
  - **Fix:** Dùng Nest `Logger` có cấu trúc và ánh xạ tập trung `Prisma.PrismaClientKnownRequestError`.
- [ ] **`P1` `[Logic/Bug]` `I18nResponseInterceptor` làm hỏng `Date`/`Buffer` thành `{}` và có thể ghi đè nội dung người dùng (`common/interceptors/i18n-response.interceptor.ts:29-46`):**
  - Đệ quy `for (const key in data)` biến `Date`/`Buffer`/`Uint8Array` thành `{}` và dịch nhầm bất kỳ chuỗi dữ liệu người dùng nào trùng key i18n. Cần bỏ qua non-plain objects và chỉ dịch trường `message` hoặc prefix `error.*`/`success.*`/`message.*`.
- [ ] **`P2` `[Security]` Swagger UI bật ở production, tắt CSP toàn cục & `bootstrap()` thiếu `.catch()` (`main.ts:46-48, 79-86, 93`):** Bảo vệ hoặc tắt `/api/docs` khi `NODE_ENV === 'production'`, bật cấu hình CSP phù hợp và log/exit khi `bootstrap()` lỗi.
- [ ] **`P2` `[Security]` `[Error-Handling]` `RolesGuard` văng 500 `TypeError` nếu `req.user` là `undefined` (`common/guards/roles.guard.ts:18-19`):** Thêm `if (!user?.role) return false;`.
- [ ] **`P2` `[Logic/Bug]` `[Error-Handling]` `MailService.sendMail()` trả `true` khi Brevo thất bại, thiếu timeout `fetch` & hardcode Gmail cá nhân (`common/mail/mail.service.ts:61-67, 121-154, 174-200, 255-257`):** Trả `false` khi Brevo fail (không rơi xuống `logFallback` trả `true`), thêm `AbortSignal.timeout(10_000)` và bỏ email cá nhân hardcode.
- [ ] **`P2` `[No-Op]` `[Security]` `rateLimit` và `corsEnabled` chỉ đọc 1 lần khi khởi động; CORS dev cho phép mọi origin kèm `credentials: true` (`app.module.ts:54-69`, `main.ts:50-76`):** Cần cơ chế dynamic throttler/CORS hoặc cảnh báo rõ cần restart; giới hạn `allowedOrigins` dev về danh sách localhost cụ thể.

---

## 2. Prisma Schema, Migrations & Database (`backend/prisma/`, `backend/src/prisma/`)

- [ ] **`P0` `[Data-Integrity]` Thiếu `onDelete: Cascade` ở `Word.owner`, `WordRelation.word`, và `Review.word` (`prisma/schema.prisma:75, 130, 148`):** Gây lỗi khóa ngoại `P2003` (500) trực tiếp khi admin xóa user (`deleteUser`) hoặc xóa từ (`deleteWord`). Cần thêm `onDelete: Cascade` (và/hoặc xóa tuần tự trong `$transaction`).
- [ ] **`P1` `[Data-Integrity]` `[Tooling]` Thiếu migration khởi tạo, migration phụ thuộc Supabase & `build:prod` dùng `prisma db push` (`prisma/migrations/`, `package.json:12`):**
  - Chạy `prisma migrate deploy` trên DB sạch bị lỗi ngay do thiếu bảng gốc; `20261017030000_harden_public_schema_access` lỗi trên Postgres không phải Supabase (`anon`, `authenticated` role); `build:prod` chạy `prisma db push` có rủi ro mất dữ liệu trên production thay vì `prisma migrate deploy`.
- [ ] **`P2` `[Performance]` Thiếu database index cho các cột truy vấn/lọc/sắp xếp thường xuyên (`prisma/schema.prisma:31-237`):**
  - `Word`: `moderationStatus`, `(moderationStatus, createdAt)`, `(ownerId, createdAt)`, `flagReason`, `type`.
  - `User`: `status`, `isActive`, `role`, `emailVerificationToken`, `resetPasswordToken`.
  - `RefreshToken`: `expiresAt`. `Review`: `wrongCount`. `AuditLog`: `targetType`, `targetId`.
- [ ] **`P2` `[Logic/Bug]` `PrismaService.onModuleDestroy()` đóng `static pool` nhưng không reset về `undefined` (`prisma/prisma.service.ts:11-33`):** Khi khởi tạo lại `PrismaService` (E2E test / hot reload) sẽ dùng lại pool đã đóng.
- [ ] **`P2` `[Tooling]` `seed-admin.ts` không tương thích Prisma 7 adapter (`prisma/seed-admin.ts:4` vs `seed-admin.js:8-11`):** Cập nhật dùng `PrismaPg` hoặc gỡ bản trùng lặp.

---

## 3. Client Module (`backend/src/client/`)

### `client/auth/` & `client/user/`
- [ ] **`P0` `[Security]` Refresh Token bị chấp nhận như Access Token 7 ngày — Token Type Confusion (`auth/auth.service.ts:515-520`, `auth/jwt.strategy.ts:27-43`):**
  - Refresh token ký bằng **cùng `JWT_SECRET`** với access token và `JwtStrategy.validate()` không kiểm tra `payload.type`. Bất kỳ refresh token nào — **kể cả đã bị thu hồi sau logout/đổi mật khẩu/revoke session** — đều dùng làm `Authorization: Bearer` hợp lệ trong 7 ngày (kể cả quyền `ADMIN`).
  - **Fix:** Ký refresh token bằng `JWT_REFRESH_SECRET` riêng và bắt buộc `payload.type === 'access'` trong `JwtStrategy.validate()`.
- [ ] **`P0` `[Security]` Bcrypt cắt 72 byte làm vô hiệu hóa hoàn toàn Refresh Token Rotation & phát hiện đánh cắp token (`auth/auth.service.ts:80-90, 185-195, 209-223, 515-520`):**
  - Refresh JWT dài ~171 ký tự; 72 byte đầu chỉ chứa header + `{"id":...,"sid":...,"type":"re` (chưa tới `iat`, `exp`, hay chữ ký). Đã kiểm chứng thực tế: `bcrypt.compareSync(OLD_TOKEN, NEW_HASH) === true`, nên token cũ sau khi rotate vẫn dùng được mãi tới lúc hết hạn và cơ chế `error.auth.token_theft` không bao giờ kích hoạt.
  - **Fix:** Hash SHA-256 (64 hex chars) trước khi đưa vào bcrypt, hoặc dùng opaque random token lưu digest SHA-256 với so sánh `crypto.timingSafeEqual`.
- [ ] **`P1` `[Security]` User bị ban/xóa (`status !== 'active'`) vẫn dùng được JWT, refresh token và đăng nhập qua `verifyEmail` (`jwt.strategy.ts:29-30`, `auth.service.ts:197-199, 232-299`):**
  - `JwtStrategy` và `refresh()` chỉ kiểm tra `!user.isActive` (bỏ qua `user.status !== 'active'`); `verifyEmail()` thậm chí không kiểm tra cả `isActive` lẫn `status` và cấp thẳng cặp token mới!
- [ ] **`P1` `[Security]` `resetPassword()` không thu hồi các phiên `RefreshToken` đang hoạt động (`auth.service.ts:378-385`):** Cần `refreshToken.deleteMany({ where: { userId } })` trong cùng `$transaction` như `changePassword()`.
- [ ] **`P1` `[Security]` Lộ thông tin tài khoản tồn tại (Account Enumeration) ở `forgotPassword`, `verifyEmail`, `resendVerification` (`auth.service.ts:236, 307-331, 429`):** Trả message/status code khác nhau khi email tồn tại vs không tồn tại.
- [ ] **`P2` `[Security]` Thiếu `@Throttle` riêng cho `POST /auth/register` (`auth.controller.ts:30-34`):** Dễ bị spam tạo tài khoản làm cạn quota 300 email/ngày của Brevo.
- [ ] **`P2` `[Data-Integrity]` `[Error-Handling]` Thiếu `$transaction`, race `P2002` khi đăng ký, race rotation đồng thời & key i18n sai/thiếu (`auth.service.ts:70-90, 120-138, 171-223, 275-291, 461-479`, `translations.ts:47-56, 106-115`):**
  - `login()`/`verifyEmail()` tạo `RefreshToken` với `hashedToken: ''` rồi update rời; `refresh()` thiếu atomic compare-and-swap; `updateProfile()` thiếu transaction và throw `'error.auth.invalid_full_name'` chưa khai báo trong `translations.ts`.
- [ ] **`P2` `[Security]` `[API/Mapping]` Thiếu `@MaxLength` ở các auth DTO & `logout()` dùng `jwtService.decode()` không xác thực (`client/auth/dto/*.ts`, `auth.service.ts:494-513`):** Thêm `@MaxLength` cho `fullName`/`avatar`/`password`; kiểm tra `Number.isInteger(decoded?.sid)` (hoặc `verify`) trong `logout()` để tránh payload giả làm xóa nhầm toàn bộ phiên.
- [ ] **`P3` `[Logic/Bug]` `crypto.randomInt(100000, 999999)` loại trừ giá trị `999999` (`auth.service.ts:127, 314, 435`):** Đổi cận trên thành `1000000`.

### `client/settings/`
- [ ] **`P0` `[Security]` `[Data-Integrity]` `deactivateAccount()` quên đặt `isActive: false` và bỏ sót `GameSession` / `AchievementUnlock` (`settings/settings.service.ts:117-142`):**
  - JWT của tài khoản vừa xóa vẫn hoạt động hợp lệ suốt 24h với tên `"Deleted User"`; bản ghi game & thành tựu không bị xóa khiến `"Deleted User"` vẫn nằm trên bảng xếp hạng công khai; đồng thời chưa yêu cầu xác nhận mật khẩu.
- [ ] **`P1` `[Logic/Bug]` `[API/Mapping]` `UpdateSettingsDto.wordTypes` không được validate, có thể làm sập 500 mọi thao tác từ vựng (`settings/dto/update-settings.dto.ts:74-76`, `settings.service.ts:102-115`):** Gửi `{ "wordTypes": [null] }` được lưu thẳng vào DB, sau đó `getValidTypes()` ném `TypeError` (500) trên mọi `POST/PATCH/import` từ vựng của user đó.
- [ ] **`P2` `[Data-Integrity]` Race read-modify-write & query thừa ở `updateSettings()` (`settings.service.ts:54-100`):** Bọc `$transaction` và trả trực tiếp kết quả update thay vì gọi lại `getSettings(userId)`.

### `client/word/`
- [ ] **`P1` `[Error-Handling]` `WordService.create()` & `update()` không bắt trùng `(word, ownerId)` (`P2002` → 500) & thiếu `.trim()` ở `create()` (`word/word.service.ts:149-159, 353-356`):** Cần trim từ và map `P2002` thành `409 Conflict`.
- [ ] **`P2` `[Logic/Bug]` `WordQueryDto` gắn `@Transform('all' → 200)` nhầm vào `page` thay vì `limit` (`word/dto/word-query.dto.ts:31-46`):** `?limit=all` bị 400, còn `?page=all` nhảy sang trang 200.
- [ ] **`P2` `[No-Op]` `[Performance]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ & `AiExtractDto.text` thiếu `@MaxLength` (`word.service.ts:19-101`, `dto/ai-extract.dto.ts:11-15`):** Payload lớn dễ gây CPU DoS với thuật toán `O(n²)` + regex động.
- [ ] **`P2` `[Logic/Bug]` `normalizeWordTypeAlias()` hỏng với loại từ có dấu gạch nối (`phrasal-verb`, `noun-phrase`, `verb-phrase`) (`word.service.ts:111-120`):** Đổi `-` thành `_` nhưng key trong `aliases` dùng khoảng trắng nên không khớp và bị ép thành `'other'`.
- [ ] **`P2` `[Security]` `[API/Mapping]` `audioUrl` chưa giới hạn protocol `http/https`, thiếu `@MaxLength` cho `synonyms`/`antonyms`, và `ImportedWordDto.contextVi` bị bỏ qua ngầm (`create-word.dto.ts:41-59`, `bulk-word-actions.dto.ts:53-56`, `word.service.ts:487-504`).**

### `client/review/`
- [ ] **`P1` `[Logic/Bug]` `[Data-Integrity]` `correctCount` bị dùng chung cho cả SM-2 streak lẫn tổng số lần đúng trọn đời (`review/review.service.ts:132-136, 250-275, 332-334, 379`, `word.service.ts:274-280, 553`):**
  - Trả lời sai 1 lần (`quality < 3`) đặt `correctCount = 0`, làm tụt ngược độ chính xác trọn đời, thời gian học ước tính và đẩy từ đã học về lại `status: 'new'`. Cần tách cột `repetitions` (SM-2 streak) khỏi `correctCount` tích lũy.
- [ ] **`P1` `[Logic/Bug]` Lệch múi giờ giữa `accuracyByDay` (UTC) và `weeklyActivity` / `getStreak` (giờ local server) (`review.service.ts:321-330, 395-422, 476-486`):** Phiên học 00:00–07:00 ở UTC+7 bị tách sang 2 ngày khác nhau, hiển thị 0% accuracy trên ngày có học; trừ cố định `86400000` ms trong `getStreak()` cũng lỗi qua ngày đổi giờ DST.
- [ ] **`P1` `[Data-Integrity]` Streak & lịch sử hoạt động bị phá vỡ khi ôn lại từ cũ do chỉ có 1 cột `Review.lastReviewed` (`review.service.ts:383-496`, `schema.prisma:136-153`):** Ôn lại từ hôm nay ghi đè `lastReviewed` của ngày cũ, làm mất ngày học quá khứ và đứt streak. Cần cân nhắc bảng `ReviewLog` append-only.
- [ ] **`P1` `[Data-Integrity]` Race condition read-modify-write trong `updateSRS()` (`review.service.ts:112-153`):** Bọc `$transaction` + optimistic lock (`updatedAt`) tránh bấm đúp ghi đè/áp dụng SM-2 hai lần.
- [ ] **`P2` `[Performance]` `getStudyStats()` chạy tuần tự 3 truy vấn `review.findMany` chồng lấn không giới hạn (`review.service.ts:195-215, 352, 384, 465`):** Gom tính từ 1 truy vấn duy nhất hoặc chạy `Promise.all`.
- [ ] **`P2` `[API/Mapping]` `[Logic/Bug]` `GET /reviews/due` thiếu query DTO (`?wordId=1.5` gây 500) & `POST /reviews/game-session` làm bẩn bảng xếp hạng (`review.controller.ts:26-37`, `review.service.ts:78-110`):** Chèn `GameSession` với `score: 0, timeSpentSeconds: 0` và cộng `correctCount` không giới hạn.

### `client/deck/`, `client/game/`, `client/achievement/`
- [ ] **`P1` `[Security]` Public `GET /decks/:id` và `POST /decks/:id/import` không kiểm tra `isCurated: true` (`deck/deck.service.ts:33-38, 67-71`):** Cho phép dò ID và import cả bộ từ nháp/chưa duyệt.
- [ ] **`P1` `[Security]` `[Logic/Bug]` Bảng xếp hạng tin tuyệt đối điểm số client gửi lên & vẫn hiển thị user bị ban/xóa (`game/game.service.ts:10-90`, `dto/game-session.dto.ts:17-27`):**
  - Cho phép gửi `score` tới `1,000,000` với `timeSpentSeconds: 0` không cần kiểm tra hợp lệ hay rate-limit; SQL `getLeaderboard()` thiếu `WHERE u.is_active = true AND u.status = 'active' AND gs.score > 0`.
- [ ] **`P2` `[Data-Integrity]` `importToLibrary()` thiếu `skipDuplicates: true` trên `createManyAndReturn` (`deck.service.ts:83-108`):** Bấm đúp đồng thời gây `P2002` (500).
- [ ] **`P2` `[Performance]` `[API/Mapping]` `listCurated()` không giới hạn `take`, trùng `DeckWord` gây `P2002` (500), `update()` không cập nhật `updatedAt` và lệch kiểu serialize BigInt (`deck.service.ts:10-25, 138-203`).**
- [ ] **`P2` `[Performance]` `AchievementService.getProgress()` quét toàn bộ bảng `review` của user 2 lần (`achievement/achievement.service.ts:98-105`).**

---

## 4. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/management/`
- [ ] **`P0` `[Data-Integrity]` `deleteUser()` luôn lỗi FK `P2003` (500) nếu user có từ vựng, để lại bản ghi `archive` mồ côi (`management/management.service.ts:722-769`):** Chèn `archive` ngoài transaction rồi gọi `prisma.user.delete` khi `Word.owner` chưa có `onDelete: Cascade`. Cần bọc `$transaction` và xóa đúng thứ tự (hoặc bật Cascade).
- [ ] **`P1` `[Security]` `update()` bỏ qua `assertNotSelf()`; `toggleStatus()` & `update(isActive: false)` không thu hồi session và làm lệch `status` (`management.service.ts:444-462, 665-695`, `dto/update-user.dto.ts:32-40`):**
  - Chặn tự sửa `role`/`isActive` và tự `resetPassword` (xem thêm `dashboard-backlog.md` P0); thu hồi `refreshToken` khi vô hiệu hóa user; chặn `toggleStatus` trên user đang `status === 'banned'`.
- [ ] **`P1` `[Security]` `getUserSessions()` làm rò rỉ cột `hashedToken` trong API response (`management.service.ts:386-398`):** Dùng `select` loại bỏ `hashedToken` giống `DashboardAuthController.getMySessions()`.
- [ ] **`P1` `[Logic/Bug]` `[Error-Handling]` `createUser()`/`update()` không chuẩn hóa `email.toLowerCase().trim()` (khóa đăng nhập user), lộ raw `P2002`/`P2025` (500) & trả `null` (200 OK) thay vì 404 (`management.service.ts:214-243, 404, 449-488, 668-774`).**
- [ ] **`P2` `[Performance]` `exportUsers()` nạp toàn bộ users + words + reviews vào RAM (`management.service.ts:163-211`):** Chuyển sang SQL aggregation (`COUNT`/`SUM`) + giới hạn/streaming export.
- [ ] **`P2` `[Data-Integrity]` `banUser()`, `resetPassword()`, `resetUserSrs()` thiếu `$transaction` nguyên tử (`management.service.ts:318-367, 518-525, 563-587`):** `resetUserSrs()` còn truyền toàn bộ `wordIds` vào `IN (...)` dễ vượt giới hạn tham số Postgres.

### `dashboard/words/`
- [ ] **`P0` `[Data-Integrity]` `deleteWord()` luôn lỗi FK `P2003` (500) với từ có `Review`/`WordRelation`, để lại bản ghi `archive` mồ côi (`words/words.service.ts:385-411`):** Bọc `$transaction`, xóa bảng con (hoặc bật Cascade), và map `P2025` → 404.
- [ ] **`P1` `[Data-Integrity]` `createWord()` và `importWords()` tạo từ không có bản ghi `Review` khởi tạo (`words.service.ts:52-68, 291-301`):** Khiến từ admin tạo/import tàng hình ở hàng đợi ôn tập `GET /reviews/due` và bộ lọc trạng thái học phía client.
- [ ] **`P1` `[No-Op]` `[Performance]` `importWords()` bỏ qua cờ `autoEnrich` & chạy N+1 `create()` tuần tự trong vòng lặp (`words.service.ts:270-327`, `dto/import-words.dto.ts:9-22`):** Dùng `createManyAndReturn` kèm tạo `Review` trong `$transaction`, và quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.
- [ ] **`P1` `[API/Mapping]` `[Error-Handling]` `addRelation()` không dùng class DTO (bỏ qua `ValidationPipe`), `updateWord`/`addRelation`/`deleteRelation` lộ raw 500 & quên cập nhật `updatedAt` (`words.controller.ts:177-188`, `words.service.ts:413-449, 510-557`).**
- [ ] **`P2` `[Logic/Bug]` Lệch chuẩn hóa giữa `getDistinctWordTypes()` và `getAllWords(type)` (`words.service.ts:112-114, 253-268`):** Lọc `adjective`/`adverb` không khớp các từ client lưu dạng `'adj'`/`'adv'`.
- [ ] **`P2` `[Performance]` `exportWords()` không có giới hạn `take` (`words.service.ts:341-358`).**

### `dashboard/moderation/`, `dashboard/config/`, `dashboard/audit/`
- [ ] **`P1` `[Logic/Bug]` `[Missing-Feature]` Vòng đời `ModerationStatus` bị ngắt kết nối với luồng client (`moderation.service.ts`, `client/word/word.service.ts:149-159, 353-356`, `client/review/review.service.ts:37-49`):** Client sửa từ `NEEDS_EDIT` không tự chuyển lại `PENDING`, và từ `REJECTED` vẫn hiện trong thư viện/ôn tập của client.
- [ ] **`P1` `[Data-Integrity]` `[Performance]` `cleanOrphanedRecords()` có race condition xóa dữ liệu mới & crash khi vượt giới hạn bind parameter Postgres (`config/config.service.ts:109-131`):**
  - Lấy toàn bộ `word.id` ngoài transaction rồi chạy `DELETE ... WHERE wordId NOT IN (wordIds)` → từ vừa tạo song song bị xóa ngay `Review`/`WordRelation`, và vượt ~32k–65k từ sẽ crash protocol. Đổi sang SQL `DELETE ... WHERE NOT EXISTS (...)` trong `$transaction`.
- [ ] **`P1` `[No-Op]` `[Missing-Feature]` Cờ `autoBackup`/`debugMode` không có logic đọc & thao tác Config/Cleaners không ghi `AuditLog` (`config.service.ts:13-131`, `config.controller.ts`, `cleaners.controller.ts`).**
- [ ] **`P1` `[Data-Integrity]` `restoreArchiveRecord()` khôi phục `Word` không tạo `Review` & không bọc `$transaction` (`audit/audit.service.ts:272-372`):** Từ khôi phục bị tàng hình với SRS; khôi phục `User` tạo ID mới làm đứt liên kết `ownerId` của từ đã archive và không gửi email mật khẩu tạm.
- [ ] **`P2` `[Performance]` `[Error-Handling]` `getArchiveLogs(search)` quét toàn bảng vào RAM, export không giới hạn `take`, `deleteArchiveRecord()` lộ `P2025` (500) & `getAuditLogs()` nuốt lỗi DB trả 200 rỗng (`audit.service.ts:148-155, 172-245, 374-385`).**
- [ ] **`P3` `[API/Mapping]` Metadata hardcode cũ (`jwtExpires: '7d'`, `version: '1.0.4-node_alpha'`) & hàm chết `checkDbHealth()` (`config.service.ts:35, 44, 159-166`).**

### `dashboard/auth/`, `dashboard/decks/`, `dashboard/analytics/`
- [ ] **`P2` `[Security]` `DashboardAuthController.refresh()` xoay vòng refresh token của member thường trước khi kiểm tra `Role.ADMIN`; route forgot/reset ở dashboard vượt qua Maintenance Mode cho mọi user (`dashboard-auth.controller.ts:56-82`).**
- [ ] **`P2` `[Security]` `DeckAdminController` mở công khai `GET` và cho user không phải `ADMIN` gọi `POST :id/import` dưới đường dẫn `/v1/dashboard/decks` (vượt Maintenance Mode) + thiếu `AuditLog` khi thêm/sửa/xóa Deck (`deck-admin.controller.ts:30-88`).**
- [ ] **`P2` `[Logic/Bug]` `AnalyticsService.getTrafficStats()` cộng dồn toàn bộ `correct_count + wrong_count` lịch sử vào 1 ngày `last_reviewed`; trùng lặp endpoint `/chart` & `/traffic`; `getRelativeTime()` có thể trả phút âm (`analytics.service.ts:131-143, 400-407`, `analytics.controller.ts:27-45`).**

---

## 5. Tooling, Dead Code & Tests (`backend/`)

- [ ] **`P2` `[Tooling]` E2E test bị hỏng, unit test lõi còn sơ sài & 35 lỗi ESLint (`test/app.e2e-spec.ts:19-24`, `auth.service.spec.ts:63-65`, `word.service.spec.ts:32-34`, `package.json`):**
  - `app.e2e-spec.ts` vẫn giữ template `GET / → 'Hello World!'`; `auth.service.spec.ts` & `word.service.spec.ts` chỉ kiểm tra `toBeDefined()`; `npm run lint` chạy `--fix` ghi đè file thay vì có thêm script `lint:check` cho CI.
- [ ] **`P2` `[Tooling]` ESLint tắt toàn bộ rule kiểm tra `any` nguy hiểm (`eslint.config.mjs:39-49`):** Bật dần `no-explicit-any` / `no-unsafe-*` để loại bỏ các ép kiểu `(this.prisma as any)`.
- [ ] **`P3` `[Tooling]` Dọn file rác đã track trong git, dead service, lockfile kép & sắp xếp lại `dependencies` (`backend/error.log`, `backend/scratch/wipe-all.js`, `backend/check_db.ts`, `src/meta/meta.service.ts`, `package.json:50-80`, `package-lock.json` + `yarn.lock`):**
  - Gỡ `error.log` (lộ đường dẫn Windows cục bộ) và thêm vào `.gitignore`; gỡ `scratch/wipe-all.js` nguy hiểm; xóa `MetaService` không dùng; chuyển `@nestjs/cli`, `@types/*` sang `devDependencies` và gỡ `@nestjs/platform-express` thừa dưới Fastify.

---

## Lộ trình xử lý đề xuất
1. **Đợt 1 (`P0` — Bảo mật & Toàn vẹn dữ liệu):**
   - Vá `JwtStrategy` (kiểm tra `payload.type === 'access'` + `user.status === 'active'`) và tách `JWT_REFRESH_SECRET` + SHA-256 pre-hash cho Refresh Token để khôi phục Rotation & phát hiện token theft.
   - Sửa `csv.util.ts` (`String(value)` + chống CSV formula injection).
   - Bổ sung `onDelete: Cascade` (và `$transaction` trong `deleteUser()` / `deleteWord()`).
   - Đặt `isActive: false` + xóa `gameSession`/`achievementUnlock` trong `deactivateAccount()`.
2. **Đợt 2 (`P1` — Bảo mật cao, Logic & Hiệu năng):**
   - Vá `SystemMaintenanceGuard` (check pathname + cache TTL), `mail.templates.ts` (`escapeHtml`), `i18n-exception.filter.ts` (bỏ `appendFileSync`, map Prisma errors), `I18nResponseInterceptor` (không làm hỏng `Date`/`Buffer`), ẩn `hashedToken` ở `getUserSessions()`, sửa `cleanOrphanedRecords()` sang SQL `NOT EXISTS`, tách `repetitions` khỏi `correctCount`, đồng bộ timezone, validate `UpdateSettingsDto.wordTypes`, kiểm tra `isCurated` & chống fake điểm leaderboard, bổ sung tạo `Review` khi admin tạo/import/restore từ.
3. **Đợt 3 (`P2`–`P3` — Tối ưu, Testing & Dọn nợ kỹ thuật):**
   - Thêm index DB + baseline migration sạch (thay `db push` ở `build:prod`), siết `DeckAdminController` & `DashboardAuthController`, dọn 35 lỗi ESLint + viết test thực chất cho `AuthService`/`WordService`/E2E, dọn `error.log`/`scratch`/dependencies thừa.
