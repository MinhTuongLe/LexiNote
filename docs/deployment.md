# ☁️ Triển khai Production, Biến môi trường & Vận hành (`docs/deployment.md`)

Tài liệu này tổng hợp bản đồ hạ tầng production, biến môi trường, quy ước package manager và cách xử lý các sự cố vận hành thường gặp của **LexiNote**.

---

## 1. Bản đồ hạ tầng Production

| Thành phần | Thư mục | Nền tảng | Production URL | Nhánh deploy | Package Manager & Lockfile |
| --- | --- | --- | --- | --- | --- |
| **Client Web** | `apps/frontend/` | Vercel | `https://lexi-note.vercel.app` | `main` | `npm` (`apps/frontend/package-lock.json`) |
| **Admin Dashboard** | `apps/dashboard/` | Vercel | `https://lexi-note-dashboard.vercel.app` | `main` | `yarn` (`apps/dashboard/yarn.lock`) |
| **REST API** | `apps/backend/` | Render | `https://lexinote-9dk0.onrender.com` | `main` | `npm` (`apps/backend/package-lock.json`) |
| **Database** | `apps/backend/prisma/` | Supabase (PostgreSQL) | PgBouncer pooler (`ap-southeast-1`) | Migrations qua Render `build:prod` | Prisma 7 (`@prisma/adapter-pg`) |
| **Chrome Extension** | `apps/extension/` | Static `.zip` trên Vercel | `https://lexi-note.vercel.app/downloads/lexinote-extension.zip` | `main` | `npm` (`apps/extension/package-lock.json`) |

> **Lưu ý quy ước lockfile:** Không tạo thêm `yarn.lock` trong `apps/backend/`, `apps/frontend/`, `apps/extension/`, và không tạo thêm `package-lock.json` trong `apps/dashboard/`.
> **Root Directory production hiện tại:** Render trỏ `apps/backend/`; Vercel Client Web trỏ `apps/frontend`; Vercel Admin Dashboard trỏ `apps/dashboard`.

---

## 2. Cấu hình Build & Start trên từng nền tảng

### Backend (Render)
- **Root Directory:** `apps/backend/`
- **Build Command:** `npm install && npx prisma generate && npm run build:prod`
  - `build:prod` thực thi: `npx prisma migrate deploy && npx nest build`
- **Start Command:** `node dist/main` (tương đương `npm run start:prod`)
- **Lưu ý quan trọng về `NODE_ENV=production`:**
  - Trên Render, `NODE_ENV=production` được bật ngay từ bước `npm install`, khiến npm bỏ qua `devDependencies`.
  - Vì vậy các gói phục vụ build (`@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg`) **phải nằm trong `dependencies`** của `apps/backend/package.json` — không được chuyển sang `devDependencies`.

### Frontend & Dashboard (Vercel)
- **Client Web:** Root `apps/frontend`, Build `npm run build` (`tsc -b && vite build`), Output `dist`, SPA rewrite tại `apps/frontend/vercel.json`. File `apps/frontend/public/downloads/lexinote-extension.zip` được copy tự động vào `dist/downloads/`.
- **Admin Dashboard:** Root `apps/dashboard`, Build `yarn build` (`tsc -b && vite build`), Output `dist`, SPA rewrite tại `apps/dashboard/vercel.json`.

---

## 3. Ma trận Biến môi trường

### Backend (`apps/backend/.env` & Render Environment)
| Biến | Bắt buộc | Mô tả |
| --- | :-: | --- |
| `PORT` | Tùy chọn | Port server (mặc định `1337`; Render tự cấp). |
| `NODE_ENV` | Có | `development` hoặc `production`. Trong `production`, `ALLOWED_ORIGINS` bắt buộc khi CORS bật và `MASTER_VERIFY_CODE` bị vô hiệu hóa hoàn toàn. |
| `DATABASE_URL` | Có | Connection string PostgreSQL (Supabase PgBouncer pooler). |
| `DIRECT_URL` | Khuyến nghị | Direct PostgreSQL URL (bỏ qua PgBouncer) dùng cho `prisma migrate` / `prisma db push` (được đọc ưu tiên trong `apps/backend/prisma.config.ts`). |
| `JWT_SECRET` | Có | Khóa ký Access Token (tối thiểu 32 ký tự). |
| `JWT_REFRESH_SECRET` | Khuyến nghị | Khóa ký Refresh Token riêng (nếu bỏ trống sẽ suy xuất bằng SHA-256 từ `JWT_SECRET`). |
| `JWT_EXPIRES_IN` | Tùy chọn | Thời hạn Access Token (mặc định `1d`). |
| `ALLOWED_ORIGINS` | Có (prod) | Danh sách origin web được phép CORS, phân tách bằng dấu phẩy (ví dụ `https://lexi-note.vercel.app,https://lexi-note-dashboard.vercel.app`). |
| `ALLOW_CHROME_EXTENSIONS` | Tùy chọn | Mặc định `true`: cho phép origin `chrome-extension://<32-char a-p id>` cho LexiNote Extension. Đặt `false` nếu muốn khóa hoàn toàn extension. |
| `ALLOWED_EXTENSION_IDS` | Tùy chọn | Danh sách Chrome Extension ID cố định (phân tách bằng dấu phẩy) khi muốn khóa chặt vào đúng ID trên Chrome Web Store. Để trống hoặc `*` cho phép cả bản `Load unpacked`. |
| `BREVO_API_KEY` | Khuyến nghị | API key Brevo HTTPS (Port 443). Nếu thiếu và không có SMTP, `MailService` rơi về console fallback (không log mã OTP). |
| `SENDER_EMAIL` / `MAIL_FROM` | Khuyến nghị | Địa chỉ email người gửi đã đăng ký trên Brevo. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Tùy chọn | Fallback Nodemailer SMTP khi không dùng Brevo. |
| `GEMINI_API_KEY` | Tùy chọn | API key Gemini phía server cho `POST /api/v1/client/words/ai-extract`. Hệ thống ưu tiên header BYOK `X-AI-Api-Key` (hoặc alias cũ `X-Gemini-Api-Key`) cho provider người dùng chọn (`gemini`, `openai`, `groq`, `openrouter`) trước khi fallback về key này hoặc heuristic. |
| `GEMINI_MODEL` | Tùy chọn | Model Gemini mặc định cho AI Extract (mặc định `gemini-2.5-flash`). |
| `ENABLE_SWAGGER` | Tùy chọn | Mặc định Swagger `/api/docs` tắt ở `production`; đặt `true` nếu cần bật tạm thời. |
| `MASTER_VERIFY_CODE` | Dev only | Mã xác thực test nhanh cho môi trường non-production (tuyệt đối bị bỏ qua khi `NODE_ENV=production`). |
| `SEED_ADMIN_PASSWORD` | Seed only | Chỉ dùng khi chạy script seed tài khoản admin ban đầu. |

### Frontend (`apps/frontend/.env` & Vercel)
- `VITE_API_URL`: URL API client (local: `http://localhost:1337/api/v1/client`, production: `https://lexinote-9dk0.onrender.com/api/v1/client`).
- `VITE_MASTER_VERIFY_CODE`: Tùy chọn cho môi trường local dev.

### Dashboard (`apps/dashboard/.env` & Vercel)
- `VITE_API_URL`: URL API admin (local: `http://localhost:1337/api/v1/dashboard`, production: `https://lexinote-9dk0.onrender.com/api/v1/dashboard`).

> **Ghi chú GitHub Actions (`.github/workflows/ci.yml`):** Workflow CI hiện chạy 4 job song song trên Node 22.x cho `apps/backend` (`npm`), `apps/frontend` (`npm`), `apps/dashboard` (`yarn`) và `apps/extension` (`npm` + `scripts/package-extension.mjs`). Khi cần chỉnh sửa `.github/workflows/ci.yml`, thực hiện trực tiếp trên GitHub Web UI (do PAT mặc định không có scope `workflow`).

---

## 4. Xử lý sự cố thường gặp (Troubleshooting)

1. **Render build lỗi `npm error could not determine executable to run` tại `npx nest build`:**
   - Kiểm tra xem `@nestjs/cli` hoặc `typescript` có bị chuyển nhầm sang `devDependencies` trong `apps/backend/package.json` hay không (xem mục 2).
2. **Request bị chặn CORS trên production:**
   - Kiểm tra `ALLOWED_ORIGINS` trên Render đã gồm đúng origin Vercel (không có dấu `/` ở cuối) và kiểm tra cờ `corsEnabled` trong bảng `SystemConfig` (có cache TTL 10 giây).
   - Header `X-Refresh-Token`, `X-AI-Api-Key` và `X-Gemini-Api-Key` đã được whitelist trong `apps/backend/src/main.ts` để phục vụ `GET /api/v1/client/auth/sessions` và Multi-Provider BYOK AI Extract.
3. **Frontend/Dashboard nhận `400 Bad Request` (`property ... should not exist`):**
   - Do global `ValidationPipe` bật `forbidNonWhitelisted: true`. Kiểm tra DTO tương ứng ở `apps/backend/` trước khi gửi thêm field mới từ UI.
4. **Prisma báo `FATAL: (ENOTFOUND) tenant/user ... not found` ở máy local:**
   - `DATABASE_URL` trong `apps/backend/.env` local đang trỏ tới project Supabase cũ đã bị xóa/tạm dừng; cập nhật lại `DATABASE_URL` / `DIRECT_URL` từ Supabase dashboard mới nhất (không commit `.env`).
5. **Render Free Tier cold-start:**
   - Request đầu tiên sau thời gian nghỉ có thể mất 30–60 giây để khởi động lại container; kiểm tra sức khỏe bằng `GET https://lexinote-9dk0.onrender.com/api/v1/client`.
