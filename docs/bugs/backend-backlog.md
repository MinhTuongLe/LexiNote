# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn **6/6 `P0`**, **18/23 `P1`**, **25 `P2`** và **2 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix backend run build` (`nest build`) & `npm --prefix backend test` (**19/19 suites, 36 tests**) đều PASS; tuy nhiên `npx eslint "src/**/*.ts"` vẫn còn lỗi formatting (và `npm run lint` tự ghi đè file qua `--fix`), nhiều spec quan trọng chỉ test `toBeDefined()`, còn `test/app.e2e-spec.ts` đang bị hỏng.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 6/6 hạng mục. |
| **`P1` (High)** | **5** | Migration khởi tạo & thay `prisma db push` ở `build:prod`; tách `repetitions` (SM-2 streak) khỏi `correctCount` trọn đời; bảng `ReviewLog` append-only giữ lịch sử streak; quyết định triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`. |
| **`P2` (Medium)** | **5** | Dynamic `rateLimit`/`corsEnabled` không cần restart; thiếu index DB trên nhiều cột hot; `ai-extract` stub; E2E/unit tests & ESLint strict `any` rules. |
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

---

## 3. Client Module (`backend/src/client/`)

### `client/word/`
- [ ] **`P2` `[No-Op]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ (`word.service.ts:19-101`):** Đã thêm `@MaxLength(10000)` cho `AiExtractDto.text`; cần tích hợp AI thực hoặc gỡ endpoint stub.

### `client/review/`
- [ ] **`P1` `[Logic/Bug]` `[Data-Integrity]` `correctCount` bị dùng chung cho cả SM-2 streak lẫn tổng số lần đúng trọn đời (`review/review.service.ts`, `word.service.ts`):**
  - Trả lời sai 1 lần (`quality < 3`) đặt `correctCount = 0`, làm tụt ngược độ chính xác trọn đời, thời gian học ước tính và đẩy từ đã học về lại `status: 'new'`. Cần tách cột `repetitions` (SM-2 streak) khỏi `correctCount` tích lũy.
- [ ] **`P1` `[Data-Integrity]` Streak & lịch sử hoạt động bị phá vỡ khi ôn lại từ cũ do chỉ có 1 cột `Review.lastReviewed` (`review.service.ts`, `schema.prisma`):** Ôn lại từ hôm nay ghi đè `lastReviewed` của ngày cũ, làm mất ngày học quá khứ và đứt streak. Cần cân nhắc bảng `ReviewLog` append-only.

---

## 4. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/words/` & `dashboard/config/`
- [ ] **`P1` `[No-Op]` `importWords()` bỏ qua cờ `autoEnrich` (`words.service.ts`, `dto/import-words.dto.ts`):** Cần quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.
- [ ] **`P1` `[No-Op]` Cờ `autoBackup`/`debugMode` chưa có logic đọc thực thi (`config.service.ts`):** Đã bổ sung `AuditLog` cho mọi thao tác Config & Cleaners; cần quyết định triển khai hoặc gỡ 2 cờ này.

---

## 5. Tooling, Dead Code & Tests (`backend/`)

- [ ] **`P2` `[Tooling]` E2E test bị hỏng, unit test lõi còn sơ sài & lỗi ESLint (`test/app.e2e-spec.ts`, `auth.service.spec.ts`, `word.service.spec.ts`, `package.json`):**
  - `app.e2e-spec.ts` vẫn giữ template `GET / → 'Hello World!'`; `auth.service.spec.ts` & `word.service.spec.ts` chỉ kiểm tra `toBeDefined()`; `npm run lint` chạy `--fix` ghi đè file thay vì có thêm script `lint:check` cho CI.
- [ ] **`P2` `[Tooling]` ESLint tắt toàn bộ rule kiểm tra `any` nguy hiểm (`eslint.config.mjs:39-49`):** Bật dần `no-explicit-any` / `no-unsafe-*` để loại bỏ các ép kiểu `(this.prisma as any)`.
- [ ] **`P3` `[Tooling]` Dọn file rác đã track trong git, dead service, lockfile kép & sắp xếp lại `dependencies` (`backend/error.log`, `backend/scratch/wipe-all.js`, `backend/check_db.ts`, `src/meta/meta.service.ts`, `package.json`, `package-lock.json` + `yarn.lock`):**
  - Gỡ `error.log` (lộ đường dẫn cục bộ) và thêm vào `.gitignore`; gỡ `scratch/wipe-all.js` nguy hiểm; xóa `MetaService` không dùng; chuyển `@nestjs/cli`, `@types/*` sang `devDependencies` và gỡ `@nestjs/platform-express` thừa dưới Fastify.

---

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1` — Schema migration & quyết định nghiệp vụ):**
   - Tách `repetitions` khỏi `correctCount` và bổ sung bảng `ReviewLog` append-only (cần migration Prisma).
   - Tạo baseline migration sạch và thay `prisma db push` bằng `prisma migrate deploy` trong `build:prod`.
   - Quyết định triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`.
2. **Đợt 2 (`P2`–`P3` — Index, Testing & Dọn nợ kỹ thuật):**
   - Thêm index DB, tích hợp hoặc gỡ `ai-extract`, xử lý dynamic `rateLimit`/`corsEnabled`, dọn lỗi ESLint + viết test thực chất cho `AuthService`/`WordService`/E2E, dọn `error.log`/`scratch`/dependencies thừa.
