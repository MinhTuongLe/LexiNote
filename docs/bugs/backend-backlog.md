# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn **6/6 `P0`**, **18/23 `P1`**, **13 `P2`** và **2 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix backend run build` (`nest build`) & `npm --prefix backend test` (**19/19 suites, 36 tests**) đều PASS; tuy nhiên `npx eslint "src/**/*.ts"` báo **35 lỗi** formatting (và `npm run lint` tự ghi đè file qua `--fix`), nhiều spec quan trọng chỉ test `toBeDefined()`, còn `test/app.e2e-spec.ts` đang bị hỏng.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 6/6 hạng mục. |
| **`P1` (High)** | **5** | Migration khởi tạo & thay `prisma db push` ở `build:prod`; tách `repetitions` (SM-2 streak) khỏi `correctCount` trọn đời; bảng `ReviewLog` append-only giữ lịch sử streak; quyết định triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`. |
| **`P2` (Medium)** | **17** | Dynamic `rateLimit`/`corsEnabled` không cần restart; thiếu index DB trên nhiều cột hot; `seed-admin.ts` Prisma 7 adapter; race `P2002`/rotation trong `auth.service.ts` + `@MaxLength` auth DTOs; `ai-extract` stub; `audioUrl` protocol & `ImportedWordDto.contextVi`; `getStudyStats()` gom query; `POST /reviews/game-session`; `listCurated()` / `AchievementService.getProgress()`; `exportUsers()` / `getArchiveLogs()`; `DashboardAuthController.refresh()` & `AnalyticsService`; E2E/unit tests & 35 lỗi ESLint. |
| **`P3` (Low)** | **1** | Dọn file rác (`error.log`, `scratch/wipe-all.js`, `check_db.ts`, `MetaService`), lockfile kép & sắp xếp lại `dependencies`/`devDependencies`. |

### Quy ước nhãn phân loại
`[Security]` · `[Data-Integrity]` · `[Logic/Bug]` · `[API/Mapping]` · `[Performance]` · `[Error-Handling]` · `[Missing-Feature]` · `[No-Op]` · `[Tooling]`

---

## 1. Cấu hình toàn cục & Common (`backend/src/main.ts`, `app.module.ts`, `common/`)

- [ ] **`P2` `[No-Op]` `rateLimit` và `corsEnabled` chỉ đọc 1 lần khi khởi động (`app.module.ts:54-69`, `main.ts:50-76`):** Cần cơ chế dynamic throttler/CORS hoặc cảnh báo rõ cần restart khi thay đổi từ dashboard (CORS dev đã giới hạn về danh sách localhost).

---

## 2. Prisma Schema, Migrations & Database (`backend/prisma/`, `backend/src/prisma/`)

- [ ] **`P1` `[Data-Integrity]` `[Tooling]` Thiếu migration khởi tạo, migration phụ thuộc Supabase & `build:prod` dùng `prisma db push` (`prisma/migrations/`, `package.json:12`):**
  - Chạy `prisma migrate deploy` trên DB sạch bị lỗi ngay do thiếu bảng gốc; `20261017030000_harden_public_schema_access` lỗi trên Postgres không phải Supabase (`anon`, `authenticated` role); `build:prod` chạy `prisma db push` có rủi ro mất dữ liệu trên production thay vì `prisma migrate deploy`.
- [ ] **`P2` `[Performance]` Thiếu database index cho các cột truy vấn/lọc/sắp xếp thường xuyên (`prisma/schema.prisma:31-237`):**
  - `Word`: `moderationStatus`, `(moderationStatus, createdAt)`, `(ownerId, createdAt)`, `flagReason`, `type`.
  - `User`: `status`, `isActive`, `role`, `emailVerificationToken`, `resetPasswordToken`.
  - `RefreshToken`: `expiresAt`. `Review`: `wrongCount`. `AuditLog`: `targetType`, `targetId`.
- [ ] **`P2` `[Tooling]` `seed-admin.ts` không tương thích Prisma 7 adapter (`prisma/seed-admin.ts:4` vs `seed-admin.js:8-11`):** Cập nhật dùng `PrismaPg` hoặc gỡ bản trùng lặp.

---

## 3. Client Module (`backend/src/client/`)

### `client/auth/` & `client/user/`
- [ ] **`P2` `[Data-Integrity]` `[Error-Handling]` Thiếu `$transaction`, race `P2002` khi đăng ký, race rotation đồng thời & key i18n sai/thiếu (`auth.service.ts:70-90, 120-138, 171-223, 275-291, 461-479`, `translations.ts:47-56, 106-115`):**
  - `login()`/`verifyEmail()` tạo `RefreshToken` với `hashedToken: ''` rồi update rời; `refresh()` thiếu atomic compare-and-swap; `updateProfile()` thiếu transaction và throw `'error.auth.invalid_full_name'` chưa khai báo trong `translations.ts`.
- [ ] **`P2` `[Security]` `[API/Mapping]` Thiếu `@MaxLength` ở các auth DTO (`client/auth/dto/*.ts`):** Thêm `@MaxLength` cho `fullName`/`avatar`/`password` (`logout()` đã kiểm tra chữ ký & `Number.isInteger(sid)`).

### `client/word/`
- [ ] **`P2` `[No-Op]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ (`word.service.ts:19-101`):** Đã thêm `@MaxLength(10000)` cho `AiExtractDto.text`; cần tích hợp AI thực hoặc gỡ endpoint stub.
- [ ] **`P2` `[Security]` `[API/Mapping]` `audioUrl` chưa giới hạn protocol `http/https`, thiếu `@MaxLength` cho `synonyms`/`antonyms`, và `ImportedWordDto.contextVi` bị bỏ qua ngầm (`create-word.dto.ts:41-59`, `bulk-word-actions.dto.ts:53-56`, `word.service.ts:487-504`).**

### `client/review/`
- [ ] **`P1` `[Logic/Bug]` `[Data-Integrity]` `correctCount` bị dùng chung cho cả SM-2 streak lẫn tổng số lần đúng trọn đời (`review/review.service.ts:132-136, 250-275, 332-334, 379`, `word.service.ts:274-280, 553`):**
  - Trả lời sai 1 lần (`quality < 3`) đặt `correctCount = 0`, làm tụt ngược độ chính xác trọn đời, thời gian học ước tính và đẩy từ đã học về lại `status: 'new'`. Cần tách cột `repetitions` (SM-2 streak) khỏi `correctCount` tích lũy.
- [ ] **`P1` `[Data-Integrity]` Streak & lịch sử hoạt động bị phá vỡ khi ôn lại từ cũ do chỉ có 1 cột `Review.lastReviewed` (`review.service.ts:383-496`, `schema.prisma:136-153`):** Ôn lại từ hôm nay ghi đè `lastReviewed` của ngày cũ, làm mất ngày học quá khứ và đứt streak. Cần cân nhắc bảng `ReviewLog` append-only.
- [ ] **`P2` `[Performance]` `getStudyStats()` chạy tuần tự 3 truy vấn `review.findMany` chồng lấn không giới hạn (`review.service.ts:195-215, 352, 384, 465`):** Gom tính từ 1 truy vấn duy nhất hoặc chạy `Promise.all`.
- [ ] **`P2` `[Logic/Bug]` `POST /reviews/game-session` làm bẩn bảng xếp hạng (`review.service.ts:78-110`):** Chèn `GameSession` với `score: 0, timeSpentSeconds: 0` và cộng `correctCount` không giới hạn (`GET /reviews/due` đã validate `wordId` là số nguyên dương).

### `client/deck/`, `client/game/`, `client/achievement/`
- [ ] **`P2` `[Performance]` `[API/Mapping]` `listCurated()` không giới hạn `take`, trùng `DeckWord` gây `P2002` (500), `update()` không cập nhật `updatedAt` và lệch kiểu serialize BigInt (`deck.service.ts:10-25, 138-203`).**
- [ ] **`P2` `[Performance]` `AchievementService.getProgress()` quét toàn bộ bảng `review` của user 2 lần (`achievement/achievement.service.ts:98-105`).**

---

## 4. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/management/`
- [ ] **`P2` `[Performance]` `exportUsers()` nạp toàn bộ users + words + reviews vào RAM (`management.service.ts:163-211`):** Chuyển sang SQL aggregation (`COUNT`/`SUM`) + giới hạn/streaming export.

### `dashboard/words/`
- [ ] **`P1` `[No-Op]` `importWords()` bỏ qua cờ `autoEnrich` (`words.service.ts:270-327`, `dto/import-words.dto.ts:9-22`):** Cần quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.

### `dashboard/config/`, `dashboard/audit/`
- [ ] **`P1` `[No-Op]` Cờ `autoBackup`/`debugMode` chưa có logic đọc thực thi (`config.service.ts:13-131`):** Đã bổ sung `AuditLog` cho mọi thao tác Config & Cleaners; cần quyết định triển khai hoặc gỡ 2 cờ này.
- [ ] **`P2` `[Performance]` `[Error-Handling]` `getArchiveLogs(search)` quét toàn bảng vào RAM, export không giới hạn `take`, `deleteArchiveRecord()` lộ `P2025` (500) & `getAuditLogs()` nuốt lỗi DB trả 200 rỗng (`audit.service.ts:148-155, 172-245, 374-385`).**

### `dashboard/auth/`, `dashboard/decks/`, `dashboard/analytics/`
- [ ] **`P2` `[Security]` `DashboardAuthController.refresh()` xoay vòng refresh token của member thường trước khi kiểm tra `Role.ADMIN`; route forgot/reset ở dashboard vượt qua Maintenance Mode cho mọi user (`dashboard-auth.controller.ts:56-82`).**
- [ ] **`P2` `[Logic/Bug]` `DeckAdminController` thiếu `AuditLog` khi thêm/sửa/xóa Deck (`deck-admin.controller.ts:30-58`):** Đã siết `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(Role.ADMIN)` trên toàn bộ controller.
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
   - Quyết định triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`.
2. **Đợt 2 (`P2`–`P3` — Tối ưu, Testing & Dọn nợ kỹ thuật):**
   - Thêm index DB, tối ưu query `getStudyStats`/`exportUsers`/`getArchiveLogs`, siết `DashboardAuthController`, dọn 35 lỗi ESLint + viết test thực chất cho `AuthService`/`WordService`/E2E, dọn `error.log`/`scratch`/dependencies thừa.
