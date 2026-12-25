# Backend — NestJS + Fastify + Prisma API (`backend/`)

> Máy chủ REST API phục vụ đồng thời cả **Client Web** (`/api/v1/client`) và **Admin Dashboard** (`/api/v1/dashboard`).  
> **URL Local:** `http://localhost:1337` · **Swagger Docs:** `http://localhost:1337/api/docs`

---

## 1. Tech Stack

- **Framework:** NestJS 11 + Fastify 5 (`@nestjs/platform-fastify`, `@fastify/helmet`, `@fastify/compress`)
- **Database & ORM:** PostgreSQL + Prisma 7 (`@prisma/adapter-pg`, `pg`)
- **Auth & Security:** Passport JWT, `bcryptjs`, `@nestjs/throttler`, global `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true, transform: true`)
- **Email:** Brevo HTTPS API (`src/common/mail/`)
- **Testing:** Jest (`npm test`, `npm run test:e2e`)

---

## 2. Cấu trúc thư mục & Modules (`backend/src/`)

Định tuyến được đăng ký qua `RouterModule.register(...)` trong `backend/src/app.module.ts` dưới global prefix `/api`:

### A. Client API (`/api/v1/client/*`)
| Module | Prefix | Endpoints chính |
| --- | --- | --- |
| `client/auth` | `/auth` | `POST register`, `login`, `refresh`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password`, `change-password`, `logout`; `GET me`; `PATCH profile` |
| `client/word` | `/words` | `GET /`, `GET :id`, `POST /`, `PATCH :id`, `DELETE :id`, `POST delete-bulk`, `POST import`, `POST ai-extract` |
| `client/review` | `/reviews` | `GET due`, `POST update`, `POST game-session`, `POST reset`, `GET stats` |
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
- `src/common/` — `SystemMaintenanceGuard`, `I18nExceptionFilter`, `I18nResponseInterceptor`, `MailModule`, decorators & CSV export helpers.

---

## 3. Contract & Quy tắc quan trọng cho Agent

1. **Strict DTO Whitelist:** `forbidNonWhitelisted: true` bật toàn cục. Khi frontend gửi thêm field mới (ví dụ vào `UpdateProfileDto`, `UpdateSettingsDto`, `ImportedWordDto`), **phải khai báo decorator `class-validator` tương ứng ở DTO** nếu không sẽ bị `400 Bad Request`.
2. **Giới hạn kích thước batch:**
   - `BulkImportWordsDto` & `BulkDeleteWordsDto`: `@ArrayMaxSize(100)`.
   - `WordQueryDto`: `limit` tối đa `200`, mặc định `20`.
   - `ReviewService.getDueWords`: giới hạn `take: 100` để tránh tràn RAM.
3. **CORS:** `backend/src/main.ts` kiểm soát `ALLOWED_ORIGINS` dựa theo `SystemConfig.security.corsEnabled`; đã bật đầy đủ `GET, HEAD, PUT, POST, PATCH, DELETE, OPTIONS` và header `Accept-Language`.
4. **An toàn DB Live:** File `backend/.env` local có thể trỏ trực tiếp Supabase live. Không chạy các lệnh reset/wipe DB; ưu tiên đọc schema tại `backend/prisma/schema.prisma`.
5. **Knowledge Graph:** Có sẵn tại `backend/graphify-out/`. Chạy `npm run graphify:update` (hoặc `graphify update .`) sau khi sửa mã nguồn backend.
6. **Danh sách lỗi & cải thiện:** Xem quy ước và trạng thái backlog tại [`docs/bugs/README.md`](../bugs/README.md) (toàn bộ backlog hiện tại đã hoàn tất).
