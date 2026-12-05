# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn toàn bộ **6/6 `P0`** và **15 `P1`** + **1 `P2`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix backend run build` (`nest build`) & `npm --prefix backend test` (**19/19 suites, 36 tests**) đều PASS; tuy nhiên `npx eslint "src/**/*.ts"` báo **35 lỗi** formatting (và `npm run lint` tự ghi đè file qua `--fix`), nhiều spec quan trọng chỉ test `toBeDefined()`, còn `test/app.e2e-spec.ts` đang bị hỏng.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 6/6 hạng mục. |
| **`P1` (High)** | **8** | Migration khởi tạo & thay `prisma db push` ở `build:prod`; tách `repetitions` (SM-2 streak) khỏi `correctCount` trọn đời; bảng `ReviewLog` append-only giữ lịch sử streak; vòng đời `ModerationStatus` phía client; `addRelation()` DTO & `updatedAt`; xử lý cờ `autoEnrich`/`autoBackup`/`debugMode` & ghi `AuditLog` cho Config/Cleaners; chuẩn hóa trả 404 thay vì `null` ở `management.service.ts`. |
| **`P2` (Medium)** | **29** | Swagger mở ở production; `RolesGuard` crash 500 nếu thiếu `req.user`; `MailService` báo `true` khi Brevo lỗi + thiếu timeout; `rateLimit`/`corsEnabled` chỉ đọc lúc boot; thiếu index DB trên nhiều cột hot; `PrismaService.pool` không reset sau `onModuleDestroy`; `WordQueryDto` đặt `'all'` nhầm sang `page`; `ai-extract` hardcode 4 từ & thiếu `@MaxLength`; N+1 / query không giới hạn RAM ở export & stats; `DeckAdminController` thiếu auth guard trên route GET/import; `AnalyticsService` cộng dồn lịch sử review vào ngày cuối; ESLint tắt toàn bộ rule unsafe-any & 35 lỗi lint. |
| **`P3` (Low)** | **3** | `crypto.randomInt(100000, 999999)` còn sót ở nhánh đăng ký (`auth.service.ts:132`); metadata `jwtExpires`/`version` hardcode cũ + `checkDbHealth()` thừa; file `error.log`, `scratch/wipe-all.js`, `check_db.ts`, `MetaService` thừa, lockfile kép & sai nhóm `dependencies`/`devDependencies`. |

### Quy ước nhãn phân loại
`[Security]` · `[Data-Integrity]` · `[Logic/Bug]` · `[API/Mapping]` · `[Performance]` · `[Error-Handling]` · `[Missing-Feature]` · `[No-Op]` · `[Tooling]`

---

## 1. Cấu hình toàn cục & Common (`backend/src/main.ts`, `app.module.ts`, `common/`)

- [ ] **`P2` `[Security]` Swagger UI bật ở production, tắt CSP toàn cục & `bootstrap()` thiếu `.catch()` (`main.ts:46-48, 79-86, 93`):** Bảo vệ hoặc tắt `/api/docs` khi `NODE_ENV === 'production'`, bật cấu hình CSP phù hợp và log/exit khi `bootstrap()` lỗi.
- [ ] **`P2` `[Security]` `[Error-Handling]` `RolesGuard` văng 500 `TypeError` nếu `req.user` là `undefined` (`common/guards/roles.guard.ts:18-19`):** Thêm `if (!user?.role) return false;`.
- [ ] **`P2` `[Logic/Bug]` `[Error-Handling]` `MailService.sendMail()` trả `true` khi Brevo thất bại, thiếu timeout `fetch` & hardcode Gmail cá nhân (`common/mail/mail.service.ts:61-67, 121-154, 174-200, 255-257`):** Trả `false` khi Brevo fail (không rơi xuống `logFallback` trả `true`), thêm `AbortSignal.timeout(10_000)` và bỏ email cá nhân hardcode.
- [ ] **`P2` `[No-Op]` `[Security]` `rateLimit` và `corsEnabled` chỉ đọc 1 lần khi khởi động; CORS dev cho phép mọi origin kèm `credentials: true` (`app.module.ts:54-69`, `main.ts:50-76`):** Cần cơ chế dynamic throttler/CORS hoặc cảnh báo rõ cần restart; giới hạn `allowedOrigins` dev về danh sách localhost cụ thể.

---

## 2. Prisma Schema, Migrations & Database (`backend/prisma/`, `backend/src/prisma/`)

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
- [ ] **`P2` `[Security]` Thiếu `@Throttle` riêng cho `POST /auth/register` (`auth.controller.ts:30-34`):** Dễ bị spam tạo tài khoản làm cạn quota 300 email/ngày của Brevo.
- [ ] **`P2` `[Data-Integrity]` `[Error-Handling]` Thiếu `$transaction`, race `P2002` khi đăng ký, race rotation đồng thời & key i18n sai/thiếu (`auth.service.ts:70-90, 120-138, 171-223, 275-291, 461-479`, `translations.ts:47-56, 106-115`):**
  - `login()`/`verifyEmail()` tạo `RefreshToken` với `hashedToken: ''` rồi update rời; `refresh()` thiếu atomic compare-and-swap; `updateProfile()` thiếu transaction và throw `'error.auth.invalid_full_name'` chưa khai báo trong `translations.ts`.
- [ ] **`P2` `[Security]` `[API/Mapping]` Thiếu `@MaxLength` ở các auth DTO & `logout()` dùng `jwtService.decode()` không xác thực (`client/auth/dto/*.ts`, `auth.service.ts:494-513`):** Thêm `@MaxLength` cho `fullName`/`avatar`/`password`; kiểm tra `Number.isInteger(decoded?.sid)` (hoặc `verify`) trong `logout()` để tránh payload giả làm xóa nhầm toàn bộ phiên.
- [ ] **`P3` `[Logic/Bug]` `crypto.randomInt(100000, 999999)` loại trừ giá trị `999999` (`auth.service.ts:132`):** Đổi cận trên còn sót ở nhánh đăng ký thành `1000000`.

### `client/settings/`
- [ ] **`P2` `[Data-Integrity]` Race read-modify-write & query thừa ở `updateSettings()` (`settings.service.ts:54-100`):** Bọc `$transaction` và trả trực tiếp kết quả update thay vì gọi lại `getSettings(userId)`.

### `client/word/`
- [ ] **`P2` `[Logic/Bug]` `WordQueryDto` gắn `@Transform('all' → 200)` nhầm vào `page` thay vì `limit` (`word/dto/word-query.dto.ts:31-46`):** `?limit=all` bị 400, còn `?page=all` nhảy sang trang 200.
- [ ] **`P2` `[No-Op]` `[Performance]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ & `AiExtractDto.text` thiếu `@MaxLength` (`word.service.ts:19-101`, `dto/ai-extract.dto.ts:11-15`):** Payload lớn dễ gây CPU DoS với thuật toán `O(n²)` + regex động.
- [ ] **`P2` `[Logic/Bug]` `normalizeWordTypeAlias()` hỏng với loại từ có dấu gạch nối (`phrasal-verb`, `noun-phrase`, `verb-phrase`) (`word.service.ts:111-120`):** Đổi `-` thành `_` nhưng key trong `aliases` dùng khoảng trắng nên không khớp và bị ép thành `'other'`.
- [ ] **`P2` `[Security]` `[API/Mapping]` `audioUrl` chưa giới hạn protocol `http/https`, thiếu `@MaxLength` cho `synonyms`/`antonyms`, và `ImportedWordDto.contextVi` bị bỏ qua ngầm (`create-word.dto.ts:41-59`, `bulk-word-actions.dto.ts:53-56`, `word.service.ts:487-504`).**

### `client/review/`
- [ ] **`P1` `[Logic/Bug]` `[Data-Integrity]` `correctCount` bị dùng chung cho cả SM-2 streak lẫn tổng số lần đúng trọn đời (`review/review.service.ts:132-136, 250-275, 332-334, 379`, `word.service.ts:274-280, 553`):**
  - Trả lời sai 1 lần (`quality < 3`) đặt `correctCount = 0`, làm tụt ngược độ chính xác trọn đời, thời gian học ước tính và đẩy từ đã học về lại `status: 'new'`. Cần tách cột `repetitions` (SM-2 streak) khỏi `correctCount` tích lũy.
- [ ] **`P1` `[Data-Integrity]` Streak & lịch sử hoạt động bị phá vỡ khi ôn lại từ cũ do chỉ có 1 cột `Review.lastReviewed` (`review.service.ts:383-496`, `schema.prisma:136-153`):** Ôn lại từ hôm nay ghi đè `lastReviewed` của ngày cũ, làm mất ngày học quá khứ và đứt streak. Cần cân nhắc bảng `ReviewLog` append-only.
- [ ] **`P2` `[Performance]` `getStudyStats()` chạy tuần tự 3 truy vấn `review.findMany` chồng lấn không giới hạn (`review.service.ts:195-215, 352, 384, 465`):** Gom tính từ 1 truy vấn duy nhất hoặc chạy `Promise.all`.
- [ ] **`P2` `[API/Mapping]` `[Logic/Bug]` `GET /reviews/due` thiếu query DTO (`?wordId=1.5` gây 500) & `POST /reviews/game-session` làm bẩn bảng xếp hạng (`review.controller.ts:26-37`, `review.service.ts:78-110`):** Chèn `GameSession` với `score: 0, timeSpentSeconds: 0` và cộng `correctCount` không giới hạn.

### `client/deck/`, `client/game/`, `client/achievement/`
- [ ] **`P2` `[Performance]` `[API/Mapping]` `listCurated()` không giới hạn `take`, trùng `DeckWord` gây `P2002` (500), `update()` không cập nhật `updatedAt` và lệch kiểu serialize BigInt (`deck.service.ts:10-25, 138-203`).**
- [ ] **`P2` `[Performance]` `AchievementService.getProgress()` quét toàn bộ bảng `review` của user 2 lần (`achievement/achievement.service.ts:98-105`).**

---

## 4. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/management/`
- [ ] **`P1` `[Logic/Bug]` `[Error-Handling]` Một số hàm quản trị vẫn trả `null` (200 OK) thay vì 404 (`management.service.ts:404, 449-488, 668-774`):** Đã chuẩn hóa `email.toLowerCase().trim()` và map `P2002`/`P2025` toàn cục; cần rà nốt các nhánh trả `null` sang `NotFoundException`.
- [ ] **`P2` `[Performance]` `exportUsers()` nạp toàn bộ users + words + reviews vào RAM (`management.service.ts:163-211`):** Chuyển sang SQL aggregation (`COUNT`/`SUM`) + giới hạn/streaming export.
- [ ] **`P2` `[Data-Integrity]` `banUser()`, `resetPassword()`, `resetUserSrs()` thiếu `$transaction` nguyên tử (`management.service.ts:318-367, 518-525, 563-587`):** `resetUserSrs()` còn truyền toàn bộ `wordIds` vào `IN (...)` dễ vượt giới hạn tham số Postgres.

### `dashboard/words/`
- [ ] **`P1` `[No-Op]` `importWords()` bỏ qua cờ `autoEnrich` (`words.service.ts:270-327`, `dto/import-words.dto.ts:9-22`):** Đã chuyển sang batch `createManyAndReturn` kèm tạo `Review` trong `$transaction`; cần quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.
- [ ] **`P1` `[API/Mapping]` `[Error-Handling]` `addRelation()` không dùng class DTO (bỏ qua `ValidationPipe`), `updateWord`/`addRelation`/`deleteRelation` quên cập nhật `updatedAt` (`words.controller.ts:177-188`, `words.service.ts:413-449, 510-557`).**
- [ ] **`P2` `[Logic/Bug]` Lệch chuẩn hóa giữa `getDistinctWordTypes()` và `getAllWords(type)` (`words.service.ts:112-114, 253-268`):** Lọc `adjective`/`adverb` không khớp các từ client lưu dạng `'adj'`/`'adv'`.
- [ ] **`P2` `[Performance]` `exportWords()` không có giới hạn `take` (`words.service.ts:341-358`).**

### `dashboard/moderation/`, `dashboard/config/`, `dashboard/audit/`
- [ ] **`P1` `[Logic/Bug]` `[Missing-Feature]` Vòng đời `ModerationStatus` bị ngắt kết nối với luồng client (`moderation.service.ts`, `client/word/word.service.ts:149-159, 353-356`, `client/review/review.service.ts:37-49`):** Client sửa từ `NEEDS_EDIT` không tự chuyển lại `PENDING`, và từ `REJECTED` vẫn hiện trong thư viện/ôn tập của client.
- [ ] **`P1` `[No-Op]` `[Missing-Feature]` Cờ `autoBackup`/`debugMode` không có logic đọc & thao tác Config/Cleaners không ghi `AuditLog` (`config.service.ts:13-131`, `config.controller.ts`, `cleaners.controller.ts`).**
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

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1` còn lại — Schema migration & quyết định nghiệp vụ):**
   - Tách `repetitions` khỏi `correctCount` và bổ sung bảng `ReviewLog` append-only (cần migration Prisma).
   - Tạo baseline migration sạch và thay `prisma db push` bằng `prisma migrate deploy` trong `build:prod`.
   - Kết nối vòng đời `ModerationStatus` ở luồng client, thêm DTO `addRelation()` + `updatedAt`, xử lý `autoEnrich`/`autoBackup`/`debugMode` & `AuditLog`, trả 404 thay vì `null` ở `management.service.ts`.
2. **Đợt 2 (`P2`–`P3` — Tối ưu, Testing & Dọn nợ kỹ thuật):**
   - Thêm index DB, siết `DeckAdminController` & `DashboardAuthController`, dọn 35 lỗi ESLint + viết test thực chất cho `AuthService`/`WordService`/E2E, dọn `error.log`/`scratch`/dependencies thừa.
