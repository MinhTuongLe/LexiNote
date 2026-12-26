# Kiến trúc hệ thống LexiNote (Monorepo Overview)

> Xem thêm bộ lược đồ trực quan (Topology, ERD Prisma, Sequence Auth/SRS/OTP, State Moderation) tại [`diagrams.md`](diagrams.md).

## 1. Luồng tổng thể

```text
┌──────────────────────────┐  ┌──────────────────────────┐  ┌──────────────────────────┐
│ apps/frontend (5173)     │  │ apps/extension (MV3)     │  │ apps/dashboard (5174)    │
│ Client Web (Learners)    │  │ Chrome Companion (Free)  │  │ Admin Portal (ADMIN)     │
└────────────┬─────────────┘  └────────────┬─────────────┘  └────────────┬─────────────┘
             │ /api/v1/client              │ /api/v1/client              │ /api/v1/dashboard
             └──────────────┬──────────────┘                             ▼
                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          apps/backend (Port 1337, prefix /api)                         │
│             NestJS 11 + Fastify 5 + Global ValidationPipe + Guards + CORS              │
│             ├── src/client/* + src/meta/*    (JWT User + BYOK Gemini)                  │
│             ├── src/dashboard/*              (JWT Admin)                               │
│             └── src/common/*                 (i18n, Mail/Brevo, Guards, CORS Util)     │
└──────────────────────────────────────────┬─────────────────────────────────────────────┘
                                           │ Prisma 7 (@prisma/adapter-pg)
                                           ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                       PostgreSQL (Supabase PgBouncer / Local)                          │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Cơ chế xác thực & bảo mật

- **JWT Access Token + Refresh Token:**
  - Client dùng `/api/v1/client/auth/*`; Admin dùng `/api/v1/dashboard/auth/*`.
  - Refresh token được lưu dạng hash trong bảng `RefreshToken`, hỗ trợ token rotation, phát hiện token reuse (thu hồi toàn bộ phiên), quản lý thiết bị đang đăng nhập (`GET /auth/sessions` kèm header `X-Refresh-Token`, `DELETE /auth/sessions/:sessionId`, `POST /auth/sessions/revoke-others`) và thu hồi khi đăng xuất.
  - Khi gặp `401`, cả `frontend` và `dashboard` dùng single-flight refresh mutex để gọi `POST /auth/refresh` một lần rồi retry request gốc.
- **Xác thực Email, Đổi Email (OTP) & Quên mật khẩu:**
  - Gửi mã OTP 6 chữ số qua Brevo HTTPS API (`BREVO_API_KEY`, `SENDER_EMAIL`), có fallback Nodemailer SMTP và console log (ẩn mã OTP).
  - Đổi email gồm 2 bước: `POST /auth/request-email-change` (xác minh mật khẩu hiện tại, gửi OTP tới email mới) → `POST /auth/confirm-email-change` (xác minh OTP, cập nhật email, cấp access token mới và thu hồi các phiên thiết bị khác).
  - Ở môi trường non-production (`NODE_ENV !== 'production'`), backend cho phép mã test `MASTER_VERIFY_CODE` (mặc định dev `123456`).
- **Global Guards & Runtime Config (`apps/backend/src/app.module.ts`, `apps/backend/src/dashboard/config/config.service.ts`):**
  - `DashboardConfigService.getRuntimeFlags()` cache 10 giây, điều khiển trực tiếp `rateLimit` (`ThrottlerGuard`), `corsEnabled` (Fastify CORS), `isMaintenanceMode` (`SystemMaintenanceGuard`), `isRegistrationOpen` và `debugMode` (`Logger.overrideLogger`).
  - `SystemMaintenanceGuard`: Khi bật chế độ bảo trì trong `SystemConfig`, API client trả `503 Service Unavailable` và `frontend` bắt sự kiện `system-maintenance` để hiện modal thông báo.
- **Validation & Serialization:**
  - `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` → **mọi field thừa không khai báo trong DTO đều bị trả `400 Bad Request`**.
  - `BigInt.prototype.toJSON` được patch ở `apps/backend/src/main.ts` vì các mốc thời gian (`createdAt`, `updatedAt`, `nextReview`, `lastReviewed`) lưu dạng `BigInt` (epoch ms).

---

## 3. Thuật toán Spaced Repetition (SRS — SM-2)

Triển khai tại `apps/backend/src/client/review/review.service.ts`:
- Khi tạo hoặc import từ mới, hệ thống tự tạo bản ghi `Review` đến hạn ngay (`interval = 0`, `easeFactor = 2.5`, `repetitions = 0`).
- Khi ôn tập (`POST /api/v1/client/reviews/update`), chất lượng ghi nhớ `quality` (`1` Hard, `3` Medium, `5` Easy):
  - `quality >= 3`: tăng cả `repetitions` (chuỗi đúng liên tiếp) và `correctCount` (tổng số lần đúng trọn đời), tính `interval` (`1` → `6` → `round(interval * easeFactor)`), cập nhật `easeFactor` (tối thiểu `1.3`).
  - `quality < 3`: reset `repetitions = 0`, `interval = 1`, tăng `wrongCount` (giữ nguyên `correctCount` trọn đời để thống kê chính xác).
  - Mọi lượt ôn tập đều ghi thêm bản ghi bất biến vào bảng `ReviewLog` (append-only) để tính streak & lịch sử hoạt động chính xác không bị ghi đè.
- Phân loại trạng thái từ (dùng chung ở Library & Stats):
  - **Mastered:** `repetitions >= 4 && interval >= 14`
  - **Learning:** đã từng ôn tập (`lastReviewed !== null || correctCount > 0 || wrongCount > 0`) nhưng chưa đạt Mastered
  - **New:** chưa ôn tập lần nào (`lastReviewed === null && correctCount === 0 && wrongCount === 0`)

---

## 4. Prisma Data Models (`apps/backend/prisma/schema.prisma`)

| Model / Enum | Vai trò |
| --- | --- |
| `User` | Tài khoản người dùng (`role`: `Role`, `status`, `avatar` emoji, JSON `settings` gồm preferences/wordTypes/audio/learning/profile) |
| `RefreshToken` | Quản lý phiên đăng nhập, thiết bị (`userAgent`, `ipAddress`) & token rotation |
| `Word` | Từ vựng cá nhân (`word`, `meaningVi`, `example`, `type`, `phonetic`, `audioUrl`, `moderationStatus`, `ownerId`) |
| `WordRelation` | Quan hệ `synonym` / `antonym` gắn với `Word` |
| `Review` | Trạng thái SRS của từng từ (`nextReview`, `lastReviewed`, `interval`, `easeFactor`, `repetitions`, `correctCount`, `wrongCount`) |
| `ReviewLog` | Lịch sử ôn tập bất biến (append-only) phục vụ tính streak, biểu đồ hoạt động & độ chính xác theo ngày |
| `Deck` & `DeckWord` | Bộ từ vựng tuyển chọn (Curated Decks: IELTS, TOEIC, IT_TECH, TRAVEL, GENERAL) |
| `GameSession` | Lịch sử chơi minigame (`GameType.MATCH_GAME`), phục vụ thống kê & bảng xếp hạng tuần |
| `AchievementUnlock` | Lưu các huy hiệu/thành tựu người dùng đã mở khóa |
| `AuditLog` | Nhật ký thao tác quản trị (Admin Dashboard) kèm `actorId`, `actorEmail`, `ipAddress` |
| `archive` | Thùng rác lưu trữ bản ghi bị xóa mềm (Trash & Recovery) |
| `SystemConfig` | Cấu hình runtime toàn cục (`isMaintenanceMode`, `isRegistrationOpen`, `rateLimit`, `corsEnabled`, `debugMode`) |

---

## 5. Thiết lập chạy Local nhanh

### Biến môi trường cần thiết
- **`apps/backend/.env`** (xem `apps/backend/.env.example`): `PORT=1337`, `NODE_ENV=development`, `ALLOWED_ORIGINS`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `BREVO_API_KEY`, `SENDER_EMAIL`; tùy chọn `ALLOW_CHROME_EXTENSIONS`, `ALLOWED_EXTENSION_IDS`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `MASTER_VERIFY_CODE`.
- **`apps/frontend/.env`** (xem `apps/frontend/.env.example`): `VITE_API_URL=http://localhost:1337/api/v1/client`, tùy chọn `VITE_MASTER_VERIFY_CODE=123456`.
- **`apps/dashboard/.env`** (xem `apps/dashboard/.env.example`): `VITE_API_URL=http://localhost:1337/api/v1/dashboard`.
> Xem ma trận biến môi trường đầy đủ và cấu hình Vercel/Render/Supabase tại [`docs/deployment.md`](../deployment.md).

### Lệnh khởi chạy
```bash
# 1. Backend (http://localhost:1337, Swagger: /api/docs)
cd apps/backend && npm install && npx prisma generate && npm run start:dev

# 2. Frontend Client (http://localhost:5173)
cd apps/frontend && npm install && npm run dev

# 3. Admin Dashboard (http://localhost:5174 — dùng yarn.lock)
cd apps/dashboard && yarn install && yarn dev

# 4. Chrome Extension MV3 (build apps/extension/dist + đóng gói lexinote-extension.zip)
npm run build:extension
```
