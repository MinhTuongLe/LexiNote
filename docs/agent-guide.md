# 🤖 Hướng dẫn nhanh cho AI Agents & Maintainers (`docs/agent-guide.md`)

> Đọc file này cùng [`docs/README.md`](README.md) trước khi chỉnh sửa mã nguồn trong monorepo **LexiNote**.

## 1. Cấu trúc Monorepo & Ranh giới phạm vi

- `backend/` — NestJS 11 + Fastify 5 + Prisma 7 + PostgreSQL (`npm` + `package-lock.json`).
  - Client API: `/api/v1/client` (`src/client/*`, `src/meta/*`).
  - Dashboard Admin API: `/api/v1/dashboard` (`src/dashboard/*`, yêu cầu `role = ADMIN`).
- `frontend/` — Client Web App: React 19 + Vite 8 + TypeScript `~5.9.3` + RTK Query + i18next (EN/VI) + **Plain CSS** (`npm` + `package-lock.json`). **Không dùng Tailwind CSS.**
- `dashboard/` — Admin Portal: React 19 + Vite 8 + TypeScript `~5.9.3` (`"strict": true`) + Tailwind CSS 4 + shadcn/Base UI + RTK Query (`yarn` + `yarn.lock`). Giao diện 100% tiếng Anh.
- `docs/` — Trung tâm tài liệu kỹ thuật, kiến trúc, triển khai, release và backlog lỗi.

## 2. Lệnh kiểm tra bắt buộc (Quality Gates)

```bash
# Backend (ESLint no-explicit-any: error, Jest unit + e2e, Nest build)
npm --prefix backend run lint:check && npm --prefix backend test && npm --prefix backend run test:e2e && npm --prefix backend run build

# Dashboard (ESLint, Vitest, strict tsc + Vite build)
npm --prefix dashboard run lint && npm --prefix dashboard test -- --run && npm --prefix dashboard run build

# Frontend (ESLint, Vitest, tsc + Vite build)
npm --prefix frontend run lint && npm --prefix frontend test -- --run && npm --prefix frontend run build
```

## 3. Quy tắc bắt buộc không được vi phạm

1. **An toàn Database Live:** Không bao giờ chạy lệnh phá hủy DB (`prisma db push --force-reset`, `migrate reset`). `backend/.env` có thể trỏ tới Supabase live.
2. **Render `NODE_ENV=production` Build:** Không chuyển `@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg` sang `devDependencies` trong `backend/package.json` — Render bỏ qua `devDependencies` khi build.
3. **Strict DTO Whitelist:** Global `ValidationPipe` bật `forbidNonWhitelisted: true`. Mọi field gửi từ frontend/dashboard đều phải có decorator `class-validator` tương ứng ở DTO backend.
4. **Quy ước Lockfile:** Giữ duy nhất `package-lock.json` ở `backend/` & `frontend/`, và `yarn.lock` ở `dashboard/`.
5. **Backlog Hygiene (`docs/bugs/`):** Sau khi fix xong một task (đã code + test logic/e2e + verify UI nếu có), **xóa hẳn** mục đó khỏi backlog thay vì để lại `[x]`.
6. **Quy trình Release:** Luôn đọc [`docs/release.md`](release.md) trước khi cập nhật `CHANGELOG.md`, merge `main`, hoặc đồng bộ thư mục `dashboard`.

## 4. Điểm vào tài liệu chi tiết

- Tổng quan & điều hướng docs: [`docs/README.md`](README.md)
- Kiến trúc, Auth, SRS SM-2 & Prisma Models: [`docs/architecture/overview.md`](architecture/overview.md) · [`docs/architecture/diagrams.md`](architecture/diagrams.md)
- Quy trình Release & Sync Production: [`docs/release.md`](release.md)
- Hạ tầng Vercel / Render / Supabase & Env Vars: [`docs/deployment.md`](deployment.md)
- Tài liệu từng package: [`docs/backend/README.md`](backend/README.md) · [`docs/frontend/README.md`](frontend/README.md) · [`docs/dashboard/README.md`](dashboard/README.md)
