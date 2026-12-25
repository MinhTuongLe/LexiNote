# LexiNote Backend — Báo Cáo Rà Soát & Backlog Cải Thiện

> **Phạm vi:** Toàn bộ thư mục `backend/` (`src/main.ts`, `src/common/`, `prisma/`, `src/client/`, `src/dashboard/`, `test/`, tooling).  
> **Ngày rà soát:** 2026-11-29  
> **Cập nhật gần nhất:** 2026-12-25 (đã xử lý & verify **6/6 `P0`**, **21/23 `P1`**, **29/30 `P2`** và **3/3 `P3`**).  
> **Kiểm tra nền tảng:** `npm --prefix backend run lint:check` (**0 lỗi**, chỉ còn warning `@typescript-eslint/no-explicit-any` cho lộ trình dọn dần `any`), `npm --prefix backend test` (**18/18 suites, 46/46 tests**), `npm --prefix backend run test:e2e` (**1/1 suite PASS**) và `npm --prefix backend run build` (`nest build`) đều **PASS**.

### Tổng quan mức độ ưu tiên (còn tồn đọng)
| Mức độ | Số lượng | Trọng tâm chính |
| --- | :---: | --- |
| **`P0` (Critical)** | **0** | Đã xử lý hoàn tất 6/6 hạng mục. |
| **`P1` (High)** | **2** | Quyết định nghiệp vụ triển khai hoặc gỡ cờ `autoEnrich` / `autoBackup` / `debugMode`. |
| **`P2` (Medium)** | **2** | Quyết định tích hợp AI thực hoặc gỡ stub `POST /words/ai-extract`; tiếp tục dọn dần các warning `no-explicit-any` để nâng từ `warn` lên `error`. |
| **`P3` (Low)** | **0** | Đã dọn sạch file rác, `MetaService`, lockfile kép và sắp xếp lại `dependencies`/`devDependencies`. |

---

## 1. Client Module (`backend/src/client/`)

### `client/word/`
- [ ] **`P2` `[No-Op]` `POST /words/ai-extract` chỉ là stub hardcode 4 từ (`word.service.ts:20-102`):** Đã thêm `@MaxLength(10000)` cho `AiExtractDto.text`; cần quyết định tích hợp AI thực hoặc gỡ endpoint stub.

---

## 2. Dashboard Module (`backend/src/dashboard/`)

### `dashboard/words/` & `dashboard/config/`
- [ ] **`P1` `[No-Op]` `importWords()` bỏ qua cờ `autoEnrich` (`words.service.ts`, `dto/import-words.dto.ts`):** Cần quyết định rõ triển khai hoặc gỡ cờ `autoEnrich`.
- [ ] **`P1` `[No-Op]` Cờ `autoBackup`/`debugMode` chưa có logic đọc thực thi (`config.service.ts`):** Đã bổ sung `AuditLog` cho mọi thao tác Config & Cleaners; cần quyết định triển khai hoặc gỡ 2 cờ này.

---

## 3. Tooling (`backend/`)

- [ ] **`P2` `[Tooling]` Hoàn tất thay thế các kiểu `any` còn lại (`eslint.config.mjs`):** Đã bật `@typescript-eslint/no-explicit-any: 'warn'` và thêm `lint:check` (0 lỗi); tiếp tục thay thế ~99 warning `any` còn lại trước khi nâng lên `'error'`.
