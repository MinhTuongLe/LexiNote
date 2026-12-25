# ☁️ Triển khai Production, Biến môi trường & Vận hành (`docs/deployment.md`)

Tài liệu này tổng hợp bản đồ hạ tầng production, biến môi trường, quy ước package manager và cách xử lý các sự cố vận hành thường gặp của **LexiNote**.

---

## 1. Bản đồ hạ tầng Production

| Thành phần | Thư mục | Nền tảng | Production URL | Nhánh deploy | Package Manager & Lockfile |
| --- | --- | --- | --- | --- | --- |
| **Client Web** | `frontend/` | Vercel | `https://lexi-note.vercel.app` | `main` | `npm` (`frontend/package-lock.json`) |
| **Admin Dashboard** | `dashboard/` | Vercel | `https://lexi-note-dashboard.vercel.app` | `main` | `yarn` (`dashboard/yarn.lock`) |
| **REST API** | `backend/` | Render | `https://lexinote-9dk0.onrender.com` | `main` | `npm` (`backend/package-lock.json`) |
| **Database** | `backend/prisma/` | Supabase (PostgreSQL) | PgBouncer pooler (`ap-southeast-1`) | Migrations qua Render `build:prod` | Prisma 7 (`@prisma/adapter-pg`) |

> **Lưu ý quy ước lockfile:** Không tạo thêm `yarn.lock` trong `backend/` hoặc `frontend/`, và không tạo thêm `package-lock.json` trong `dashboard/`.

---

## 2. Cấu hình Build & Start trên từng nền tảng

### Backend (Render)
- **Root Directory:** `backend`
- **Build Command:** `npm install && npm run build:prod`
  - `build:prod` thực thi: `npx prisma migrate deploy && npx nest build`
- **Start Command:** `npm run start:prod` (`node dist/main.js`)
- **Lưu ý quan trọng về `NODE_ENV=production`:**
  - Trên Render, `NODE_ENV=production` được bật ngay từ bước `npm install`, khiến npm bỏ qua `devDependencies`.
  - Vì vậy các gói phục vụ build (`@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg`) **phải nằm trong `dependencies`** của `backend/package.json` — không được chuyển sang `devDependencies`.

### Frontend & Dashboard (Vercel)
- **Client Web:** Root `frontend/`, Build `npm run build` (`tsc -b && vite build`), Output `dist`, SPA rewrite tại `frontend/vercel.json`.
- **Admin Dashboard:** Root `dashboard/`, Build `yarn build` (`tsc -b && vite build`), Output `dist`, SPA rewrite tại `dashboard/vercel.json`.

---

## 3. Ma trận Biến môi trường

### Backend (`backend/.env` & Render Environment)
| Biến | Bắt buộc | Mô tả |
| --- | :-: | --- |
| `PORT` | Tùy chọn | Port server (mặc định `1337`; Render tự cấp). |
| `NODE_ENV` | Có | `development` hoặc `production`. Trong `production`, `ALLOWED_ORIGINS` bắt buộc khi CORS bật và `MASTER_VERIFY_CODE` bị vô hiệu hóa hoàn toàn. |
| `DATABASE_URL` | Có | Connection string PostgreSQL (Supabase PgBouncer pooler). |
| `DIRECT_URL` | Khuyến nghị | Direct PostgreSQL URL (bỏ qua PgBouncer) dùng cho `prisma migrate` / `prisma db push` (được đọc ưu tiên trong `backend/prisma.config.ts`). |
| `JWT_SECRET` | Có | Khóa ký Access Token (tối thiểu 32 ký tự). |
| `JWT_REFRESH_SECRET` | Khuyến nghị | Khóa ký Refresh Token riêng (nếu bỏ trống sẽ suy xuất bằng SHA-256 từ `JWT_SECRET`). |
| `JWT_EXPIRES_IN` | Tùy chọn | Thời hạn Access Token (mặc định `1d`). |
| `ALLOWED_ORIGINS` | Có (prod) | Danh sách origin được phép CORS, phân tách bằng dấu phẩy (ví dụ `https://lexi-note.vercel.app,https://lexi-note-dashboard.vercel.app`). |
| `BREVO_API_KEY` | Khuyến nghị | API key Brevo HTTPS (Port 443). Nếu thiếu và không có SMTP, `MailService` rơi về console fallback (không log mã OTP). |
| `SENDER_EMAIL` / `MAIL_FROM` | Khuyến nghị | Địa chỉ email người gửi đã đăng ký trên Brevo. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Tùy chọn | Fallback Nodemailer SMTP khi không dùng Brevo. |
| `GEMINI_API_KEY` | Tùy chọn | API key Gemini cho `POST /api/v1/client/words/ai-extract`. Nếu bỏ trống hoặc lỗi, tự động fallback về bộ trích xuất heuristic cục bộ. |
| `GEMINI_MODEL` | Tùy chọn | Model Gemini cho AI Extract (mặc định `gemini-2.5-flash`). |
| `ENABLE_SWAGGER` | Tùy chọn | Mặc định Swagger `/api/docs` tắt ở `production`; đặt `true` nếu cần bật tạm thời. |
| `MASTER_VERIFY_CODE` | Dev only | Mã xác thực test nhanh cho môi trường non-production (tuyệt đối bị bỏ qua khi `NODE_ENV=production`). |
| `SEED_ADMIN_PASSWORD` | Seed only | Chỉ dùng khi chạy script seed tài khoản admin ban đầu. |

### Frontend (`frontend/.env` & Vercel)
- `VITE_API_URL`: URL API client (local: `http://localhost:1337/api/v1/client`, production: `https://lexinote-9dk0.onrender.com/api/v1/client`).
- `VITE_MASTER_VERIFY_CODE`: Tùy chọn cho môi trường local dev.

### Dashboard (`dashboard/.env` & Vercel)
- `VITE_API_URL`: URL API admin (local: `http://localhost:1337/api/v1/dashboard`, production: `https://lexinote-9dk0.onrender.com/api/v1/dashboard`).

---

## 4. Xử lý sự cố thường gặp (Troubleshooting)

1. **Render build lỗi `npm error could not determine executable to run` tại `npx nest build`:**
   - Kiểm tra xem `@nestjs/cli` hoặc `typescript` có bị chuyển nhầm sang `devDependencies` trong `backend/package.json` hay không (xem mục 2).
2. **Request bị chặn CORS trên production:**
   - Kiểm tra `ALLOWED_ORIGINS` trên Render đã gồm đúng origin Vercel (không có dấu `/` ở cuối) và kiểm tra cờ `corsEnabled` trong bảng `SystemConfig` (có cache TTL 10 giây).
   - Header `X-Refresh-Token` đã được whitelist trong `backend/src/main.ts` để phục vụ `GET /api/v1/client/auth/sessions`.
3. **Frontend/Dashboard nhận `400 Bad Request` (`property ... should not exist`):**
   - Do global `ValidationPipe` bật `forbidNonWhitelisted: true`. Kiểm tra DTO tương ứng ở `backend/` trước khi gửi thêm field mới từ UI.
4. **Prisma báo `FATAL: (ENOTFOUND) tenant/user ... not found` ở máy local:**
   - `DATABASE_URL` trong `backend/.env` local đang trỏ tới project Supabase cũ đã bị xóa/tạm dừng; cập nhật lại `DATABASE_URL` / `DIRECT_URL` từ Supabase dashboard mới nhất (không commit `.env`).
5. **Render Free Tier cold-start:**
   - Request đầu tiên sau thời gian nghỉ có thể mất 30–60 giây để khởi động lại container; kiểm tra sức khỏe bằng `GET https://lexinote-9dk0.onrender.com/api/v1/client`.
