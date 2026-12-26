# 🤖 Hướng dẫn nhanh cho AI Agents & Maintainers (`docs/agent-guide.md`)

> Đọc file này cùng [`docs/README.md`](README.md) trước khi chỉnh sửa mã nguồn trong monorepo **LexiNote**.

## 1. Cấu trúc Monorepo & Ranh giới phạm vi (`apps/`)

- `apps/backend/` — NestJS 11 + Fastify 5 + Prisma 7 + PostgreSQL (`npm` + `package-lock.json`).
  - Client API: `/api/v1/client` (`src/client/*`, `src/meta/*`).
  - Dashboard Admin API: `/api/v1/dashboard` (`src/dashboard/*`, yêu cầu `role = ADMIN`).
- `apps/frontend/` — Client Web App: React 19 + Vite 8 + TypeScript `~5.9.3` + RTK Query + i18next (EN/VI) + **Plain CSS** (`npm` + `package-lock.json`). **Không dùng Tailwind CSS.**
- `apps/dashboard/` — Admin Portal: React 19 + Vite 8 + TypeScript `~5.9.3` (`"strict": true`) + Tailwind CSS 4 + shadcn/Base UI + RTK Query (`yarn` + `yarn.lock`). Giao diện 100% tiếng Anh.
- `apps/extension/` — Chrome Extension MV3 Companion: React 19 + Vite 8 + TypeScript (`"strict": true`) + Shadow DOM + Plain CSS (`npm` + `package-lock.json`). Build đóng gói `.zip` vào `apps/frontend/public/downloads/lexinote-extension.zip`.
- `docs/` — Trung tâm tài liệu kỹ thuật, kiến trúc, triển khai, release và backlog lỗi.
- `scripts/` — Script vận hành (`check-production.mjs`, `package-extension.mjs`).

## 2. Lệnh kiểm tra bắt buộc (Quality Gates)

Từ thư mục gốc repo (qua root `package.json`):

```bash
# Chạy toàn bộ 4 apps
npm run lint:all && npm run test:all && npm run build:all

# Hoặc từng package riêng lẻ:
npm run lint:backend && npm run test:backend && npm run build:backend
npm run lint:frontend && npm run test:frontend && npm run build:frontend
npm run lint:dashboard && npm run test:dashboard && npm run build:dashboard
npm run lint:extension && npm run test:extension && npm run build:extension
```

## 3. Quy tắc bắt buộc không được vi phạm

1. **An toàn Database Live:** Không bao giờ chạy lệnh phá hủy DB (`prisma db push --force-reset`, `migrate reset`). `apps/backend/.env` có thể trỏ tới Supabase live.
2. **Render `NODE_ENV=production` Build:** Không chuyển `@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg` sang `devDependencies` trong `apps/backend/package.json` — Render bỏ qua `devDependencies` khi build.
3. **Strict DTO Whitelist:** Global `ValidationPipe` bật `forbidNonWhitelisted: true`. Mọi field gửi từ frontend/dashboard/extension đều phải có decorator `class-validator` tương ứng ở DTO backend.
4. **Quy ước Lockfile:** Giữ duy nhất `package-lock.json` ở `apps/backend/`, `apps/frontend/`, `apps/extension/`, và `yarn.lock` ở `apps/dashboard/`.
5. **Backlog Hygiene (`docs/bugs/`):** Sau khi fix xong một task (đã code + test logic/e2e + verify UI nếu có), **xóa hẳn** mục đó khỏi backlog thay vì để lại `[x]`.
6. **GitHub PAT (`workflow` scope):** Không trộn chỉnh sửa `.github/workflows/*` vào commit thường nếu PAT chưa có scope `workflow` (xem [`docs/release.md`](release.md)).
7. **Quy trình Release:** Luôn đọc [`docs/release.md`](release.md) trước khi cập nhật `CHANGELOG.md`, merge `main`, hoặc đồng bộ thư mục `dashboard`.

## 4. Điểm vào tài liệu chi tiết

- Tổng quan & điều hướng docs: [`docs/README.md`](README.md)
- Kiến trúc, Auth, SRS SM-2 & Prisma Models: [`docs/architecture/overview.md`](architecture/overview.md) · [`docs/architecture/diagrams.md`](architecture/diagrams.md)
- Quy trình Release & Sync Production: [`docs/release.md`](release.md)
- Hạ tầng Vercel / Render / Supabase & Env Vars: [`docs/deployment.md`](deployment.md)
- Tài liệu từng package: [`docs/backend/README.md`](backend/README.md) · [`docs/frontend/README.md`](frontend/README.md) · [`docs/dashboard/README.md`](dashboard/README.md) · [`docs/extension/README.md`](extension/README.md)
