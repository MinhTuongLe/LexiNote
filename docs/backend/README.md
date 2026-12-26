# Backend — NestJS + Fastify + Prisma API (`apps/backend/`)

> Máy chủ REST API phục vụ đồng thời cả **Client Web** (`/api/v1/client`) và **Admin Dashboard** (`/api/v1/dashboard`).  
> **URL Local:** `http://localhost:1337` · **Swagger Docs:** `http://localhost:1337/api/docs`

---

## 1. Tech Stack

- **Framework:** NestJS 11 + Fastify 5 (`@nestjs/platform-fastify`, `@fastify/helmet`, `@fastify/compress`)
- **Database & ORM:** PostgreSQL + Prisma 7 (`@prisma/adapter-pg`, `pg`)
- **Auth & Security:** Passport JWT, `bcryptjs`, `@nestjs/throttler`, global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true, transform: true`)
- **Email:** Brevo HTTPS API + fallback Nodemailer SMTP (`src/common/mail/`)
- **AI Extraction & Lookup:** Hỗ trợ **Multi-Provider BYOK** (`gemini`, `openai`, `groq`, `openrouter`) qua header `X-AI-Api-Key` (tương thích ngược `X-Gemini-Api-Key`) + `model` allowlist theo từng provider (`ai-extract`, `ai-test`, `ai-lookup`), ưu tiên key người dùng (không log), fallback về `GEMINI_API_KEY` server và bộ trích xuất heuristic cục bộ
- **Notifications & Web Push:** Hộp thư thông báo trong app (`Notification`) + W3C Web Push miễn phí qua `web-push@4.0.0` (VAPID: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) + endpoint cron `POST /notifications/dispatch` bảo vệ bằng `X-Cron-Secret` (`CRON_SECRET`) cho GitHub Actions `.github/workflows/study-reminders.yml`
- **Code Quality & Testing:** ESLint (`@typescript-eslint/no-explicit-any: "error"`, `npm run lint:check`), Jest unit & Fastify E2E (`npm test`, `npm run test:e2e`)

---

## 2. Cấu trúc thư mục & Modules (`apps/backend/src/`)

Định tuyến được đăng ký qua `RouterModule.register(...)` trong `apps/backend/src/app.module.ts` dưới global prefix `/api`:

### A. Client API (`/api/v1/client/*`)
| Module | Prefix | Endpoints chính |
| --- | --- | --- |
| `client/auth` | `/auth` | `POST register`, `login`, `refresh`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password`, `change-password`, `logout`, `request-email-change`, `confirm-email-change`, `sessions/revoke-others`; `GET me`, `sessions`; `PATCH profile`; `DELETE sessions/:sessionId`, `sessions` |
| `client/word` | `/words` | `GET /`, `GET :id`, `POST /`, `PATCH :id`, `DELETE :id`, `POST delete-bulk`, `POST import`, `POST ai-extract`, `POST ai-test`, `POST ai-lookup` |
| `client/notification` | `/notifications` | `GET /`, `GET unread-count`, `PATCH :id/read`, `PATCH read-all`, `DELETE :id`, `DELETE read`, `GET push/config`, `GET push/subscriptions`, `POST push/subscribe`, `POST push/unsubscribe`, `DELETE push/subscriptions/:id`, `POST push/test`, `POST dispatch` (`X-Cron-Secret`) |
| `client/review` | `/reviews` | `GET due`, `POST update`, `POST reset`, `GET stats` |
| `client/deck` | `/decks` | `GET curated`, `GET :id`, `POST :id/import` |
| `client/game` | `/games` | `POST session`, `GET leaderboard` |
| `client/achievement` | `/user/achievements` | `GET /`, `POST :id/unlock` |
| `client/settings` | `/settings` | `GET /`, `PATCH /`, `PATCH deactivate` |
| `client/user` | *(service nội bộ)* | Hỗ trợ thao tác user cho các module client |
| `meta` | `/` | `GET /` (health check), `GET /dashboard` (dashboard stats cho client) |

### B. Dashboard / Admin API (`/api/v1/dashboard/*`)
Yêu cầu đăng nhập admin (`role = ADMIN`):
- `dashboard/auth` (`/auth`), `dashboard/analytics` (`/analytics`), `dashboard/management` (`/management`), `dashboard/words` (`/words`), `dashboard/decks` (`/decks`), `dashboard/moderation` (`/moderation`), `dashboard/audit` (`/audit`), `dashboard/config` (`/config`, cleaners).

### C. Shared / Infrastructure
- `src/prisma/` — `PrismaService` & `PrismaModule`
- `src/common/` — `SystemMaintenanceGuard`, `I18nExceptionFilter`, `I18nResponseInterceptor`, `MailModule`, shared request types (`src/common/types/request.types.ts`), decorators & CSV export helpers.

---

## 3. Contract & Quy tắc quan trọng cho Agent

1. **Strict DTO Whitelist:** `forbidNonWhitelisted: true` bật toàn cục. Khi frontend gửi thêm field mới (ví dụ vào `UpdateProfileDto`, `UpdateSettingsDto`, `ImportedWordDto`), **phải khai báo decorator `class-validator` tương ứng ở DTO** nếu không sẽ bị `400 Bad Request`.
2. **Zero Explicit `any`:** `apps/backend/eslint.config.mjs` bật `@typescript-eslint/no-explicit-any: "error"`. Dùng `AuthenticatedRequest` / `HttpMetadataRequest` từ `src/common/types/request.types.ts` và kiểu Prisma thay cho `any`. Kiểm tra bằng `npm run lint:check`.
3. **Render `NODE_ENV=production` Build Deps:** Render cài gói với `NODE_ENV=production` rồi chạy `npm run build:prod`. **Giữ nguyên** `@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg` trong `dependencies` của `apps/backend/package.json`.
4. **Giới hạn kích thước batch:**
   - `BulkImportWordsDto` & `BulkDeleteWordsDto`: `@ArrayMaxSize(100)`.
   - `WordQueryDto`: `limit` tối đa `200`, mặc định `20`.
   - `ReviewService.getDueWords`: giới hạn `take: 100` để tránh tràn RAM.
5. **CORS & Runtime Flags:** `apps/backend/src/main.ts` (sử dụng `src/common/utils/cors.util.ts`) kiểm soát `ALLOWED_ORIGINS` động theo `DashboardConfigService.getRuntimeFlags()` (TTL 10s), hỗ trợ thêm origin `chrome-extension://<32-char a-p id>` qua `ALLOW_CHROME_EXTENSIONS` / `ALLOWED_EXTENSION_IDS`, và đã whitelist đầy đủ các header `Content-Type`, `Authorization`, `Accept`, `Accept-Language`, `X-Refresh-Token`, `X-AI-Api-Key`, `X-Gemini-Api-Key`. Cờ `debugMode` điều khiển trực tiếp `Logger.overrideLogger(...)`.
6. **An toàn DB Live:** File `apps/backend/.env` local có thể trỏ trực tiếp Supabase live. Không chạy các lệnh reset/wipe DB; ưu tiên đọc schema tại `apps/backend/prisma/schema.prisma`.
7. **Knowledge Graph:** Có sẵn tại `apps/backend/graphify-out/`. Chạy `npm run graphify:update` (hoặc `graphify update .`) sau khi sửa mã nguồn backend nếu môi trường có cài `graphify`.
8. **Danh sách lỗi & cải thiện:** Xem quy ước và trạng thái backlog tại [`docs/bugs/README.md`](../bugs/README.md) (toàn bộ backlog hiện tại đã hoàn tất).
