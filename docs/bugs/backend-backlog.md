# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-05 (đã dọn **6/6 `P0`**, **21/23 `P1`**, **26 `P2`** và **2 `P3`** đã fix & verify).  
> **Kiểm tra nền tảng:** `npm --prefix backend run build` (`nest build`) & `npm --prefix backend test` (**19/19 suites, 39 tests**) đều PASS; tuy nhiên `npx eslint "src/**/*.ts"` vẫn còn lỗi formatting (và `npm run lint` tự ghi đè file qua `--fix`), nhiều spec quan trọng chỉ test `toBeDefined()`, còn `test/app.e2e-spec.ts` đang bị hỏng.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 6/6 hạng mục. |
| **`P1` (High)** | **2** | Quyết định nghiệp vụ triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`. |
| **`P2` (Medium)** | **4** | Dynamic `rateLimit`/`corsEnabled` không cần restart; `ai-extract` stub; E2E/unit tests & ESLint strict `any` rules. |
| **`P3` (Low)** | **1** | Dọn file rác (`error.log`, `scratch/wipe-all.js`, `check_db.ts`, `MetaService`), lockfile kép & sắp xếp lại `dependencies`/`devDependencies`. |

### Quy ước nhãn phân loại
`[Security]` · `[Data-Integrity]` · `[Logic/Bug]` · `[API/Mapping]` · `[Performance]` · `[Error-Handling]` · `[Missing-Feature]` · `[No-Op]` · `[Tooling]`

---

## 1. Cấu hình toàn cục & Common (`backend/src/main.ts`, `app.module.ts`, `common/`)

- [ ] **`P2` `[No-Op]` `rateLimit` và `corsEnabled` chỉ đọc 1 lần khi khởi động (`app.module.ts:54-69`, `main.ts:50-76`):** Cần cơ chế dynamic throttler/CORS hoặc cảnh báo rõ cần restart khi thay đổi từ dashboard (CORS dev đã giới hạn về danh sách localhost).

---

## 2. Client Module (`backend/src/client/`)

### `client/word/`
- [ ] **`P2` `[No-Op]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ (`word.service.ts:19-101`):** Đã thêm `@MaxLength(10000)` cho `AiExtractDto.text`; cần tích hợp AI thực hoặc gỡ endpoint stub.

---

## 3. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/words/` & `dashboard/config/`
- [ ] **`P1` `[No-Op]` `importWords()` bỏ qua cờ `autoEnrich` (`words.service.ts`, `dto/import-words.dto.ts`):** Cần quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.
- [ ] **`P1` `[No-Op]` Cờ `autoBackup`/`debugMode` chưa có logic đọc thực thi (`config.service.ts`):** Đã bổ sung `AuditLog` cho mọi thao tác Config & Cleaners; cần quyết định triển khai hoặc gỡ 2 cờ này.

---

## 4. Tooling, Dead Code & Tests (`backend/`)

- [ ] **`P2` `[Tooling]` E2E test bị hỏng, unit test lõi còn sơ sài & lỗi ESLint (`test/app.e2e-spec.ts`, `auth.service.spec.ts`, `word.service.spec.ts`, `package.json`):**
  - `app.e2e-spec.ts` vẫn giữ template `GET / → 'Hello World!'`; `auth.service.spec.ts` & `word.service.spec.ts` chỉ kiểm tra `toBeDefined()`; `npm run lint` chạy `--fix` ghi đè file thay vì có thêm script `lint:check` cho CI.
- [ ] **`P2` `[Tooling]` ESLint tắt toàn bộ rule kiểm tra `any` nguy hiểm (`eslint.config.mjs:39-49`):** Bật dần `no-explicit-any` / `no-unsafe-*` để loại bỏ các ép kiểu `(this.prisma as any)`.
- [ ] **`P3` `[Tooling]` Dọn file rác đã track trong git, dead service, lockfile kép & sắp xếp lại `dependencies` (`backend/error.log`, `backend/scratch/wipe-all.js`, `backend/check_db.ts`, `src/meta/meta.service.ts`, `package.json`, `package-lock.json` + `yarn.lock`):**
  - Gỡ `error.log` (lộ đường dẫn cục bộ) và thêm vào `.gitignore`; gỡ `scratch/wipe-all.js` nguy hiểm; xóa `MetaService` không dùng; chuyển `@nestjs/cli`, `@types/*` sang `devDependencies` và gỡ `@nestjs/platform-express` thừa dưới Fastify.

---

## Lộ trình xử lý đề xuất (phần còn lại)
1. **Đợt 1 (`P1` — Quyết định nghiệp vụ):**
   - Quyết định triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`.
2. **Đợt 2 (`P2`–`P3` — Testing, Runtime Config & Dọn nợ kỹ thuật):**
   - Tích hợp hoặc gỡ `ai-extract`, xử lý dynamic `rateLimit`/`corsEnabled`, dọn lỗi ESLint + viết test thực chất cho `AuthService`/`WordService`/E2E, dọn `error.log`/`scratch`/dependencies thừa.
