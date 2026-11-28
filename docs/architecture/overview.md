# Kiến trúc hệ thống LexiNote (Monorepo Overview)

## 1. Luồng tổng thể

```text
┌──────────────────────────┐        ┌──────────────────────────┐
│  frontend/ (Port 5173)   │        │  dashboard/ (Port 5174)  │
│  Client Web (Learners)   │        │  Admin Portal (ADMIN)    │
└────────────┬─────────────┘        └────────────┬─────────────┘
             │ /api/v1/client                    │ /api/v1/dashboard
             ▼                                   ▼
┌──────────────────────────────────────────────────────────────┐
│                backend/ (Port 1337, prefix /api)             │
│   NestJS 11 + Fastify 5 + Global ValidationPipe + Guards     │
│   ├── src/client/* + src/meta/*    (JWT User)                │
│   ├── src/dashboard/*              (JWT Admin)               │
│   └── src/common/*                 (i18n, Mail/Brevo, Guards)│
└──────────────────────────────┬───────────────────────────────┘
                               │ Prisma 7 (@prisma/adapter-pg)
                               ▼
┌──────────────────────────────────────────────────────────────┐
│              PostgreSQL (Supabase PgBouncer / Local)         │
└──────────────────────────────────────────────────────────────┘
```

---

## 2. Cơ chế xác thực & bảo mật

- **JWT Access Token + Refresh Token:**
  - Client dùng `/api/v1/client/auth/*`; Admin dùng `/api/v1/dashboard/auth/*`.
  - Refresh token được lưu trong bảng `RefreshToken` và hỗ trợ thu hồi khi đăng xuất.
  - Khi gặp `401`, client tự gọi `POST /auth/refresh` để cấp token mới và retry request gốc.
- **Xác thực Email & Quên mật khẩu:**
  - Gửi mã 6 chữ số qua Brevo HTTPS API (`BREVO_API_KEY`, `SENDER_EMAIL`).
  - Ở môi trường non-production (`NODE_ENV !== 'production'`), backend cho phép mã test `MASTER_VERIFY_CODE` (mặc định dev `123456`).
- **Global Guards (`backend/src/app.module.ts`):**
  - `ThrottlerGuard`: Rate limit đọc động từ bảng `SystemConfig` (mặc định 100 req/phút).
  - `SystemMaintenanceGuard`: Khi bật chế độ bảo trì trong `SystemConfig`, API client trả `503 Service Unavailable` và `frontend` bắt sự kiện `system-maintenance` để hiện modal thông báo.
- **Validation & Serialization:**
  - `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` → **mọi field thừa không khai báo trong DTO đều bị trả `400 Bad Request`**.
  - `BigInt.prototype.toJSON` được patch ở `backend/src/main.ts` vì các mốc thời gian (`createdAt`, `updatedAt`, `nextReview`, `lastReviewed`) lưu dạng `BigInt` (epoch ms).

---

## 3. Thuật toán Spaced Repetition (SRS — SM-2)

Triển khai tại `backend/src/client/review/review.service.ts`:
- Khi tạo hoặc import từ mới, hệ thống tự tạo bản ghi `Review` đến hạn ngay (`interval = 0`, `easeFactor = 2.5`).
- Khi ôn tập (`POST /api/v1/client/reviews/update`), chất lượng ghi nhớ `quality` (`1` Hard, `3` Medium, `5` Easy):
  - `quality >= 3`: tăng `correctCount`, tính `interval` (`1` → `6` → `round(interval * easeFactor)`), cập nhật `easeFactor` (tối thiểu `1.3`).
  - `quality < 3`: reset `correctCount = 0`, `interval = 1`, tăng `wrongCount`.
- Phân loại trạng thái từ (dùng chung ở Library & Stats):
  - **New:** `correctCount === 0`
  - **Mastered:** `correctCount >= 4 && interval >= 14`
  - **Learning:** còn lại (`correctCount > 0` nhưng chưa đạt Mastered)

---

## 4. Prisma Data Models (`backend/prisma/schema.prisma`)

| Model / Enum | Vai trò |
| --- | --- |
| `User` | Tài khoản người dùng (`role`: `Role`, `status`, `avatar` emoji, JSON `settings` gồm preferences/wordTypes/audio/learning/profile) |
| `RefreshToken` | Quản lý phiên đăng nhập & token rotation |
| `Word` | Từ vựng cá nhân (`word`, `meaningVi`, `example`, `type`, `phonetic`, `audioUrl`, `ownerId`) |
| `WordRelation` | Quan hệ `synonym` / `antonym` gắn với `Word` |
| `Review` | Trạng thái SRS của từng từ (`nextReview`, `lastReviewed`, `interval`, `easeFactor`, `correctCount`, `wrongCount`) |
| `Deck` & `DeckWord` | Bộ từ vựng tuyển chọn (Curated Decks: IELTS, TOEIC, IT_TECH, TRAVEL, GENERAL) |
| `GameSession` | Lịch sử chơi minigame (`GameType.MATCH_GAME`), phục vụ thống kê & bảng xếp hạng tuần |
| `AchievementUnlock` | Lưu các huy hiệu/thành tựu người dùng đã mở khóa |
| `AuditLog` | Nhật ký thao tác quản trị (Admin Dashboard) |
| `archive` | Thùng rác lưu trữ bản ghi bị xóa mềm (Trash & Recovery) |
| `SystemConfig` | Cấu hình hệ thống toàn cục (maintenance mode, rate limit, CORS, backup...) |

---

## 5. Thiết lập chạy Local nhanh

### Biến môi trường cần thiết
- **`backend/.env`** (xem `backend/.env.example`): `PORT=1337`, `NODE_ENV=development`, `ALLOWED_ORIGINS`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `BREVO_API_KEY`, `SENDER_EMAIL`, tùy chọn `MASTER_VERIFY_CODE`.
- **`frontend/.env`** (xem `frontend/.env.example`): `VITE_API_URL=http://localhost:1337/api/v1/client`, tùy chọn `VITE_MASTER_VERIFY_CODE=123456`.
- **`dashboard/.env`** (xem `dashboard/.env.example`): `VITE_API_URL=http://localhost:1337/api/v1/dashboard`.

### Lệnh khởi chạy
```bash
# 1. Backend (http://localhost:1337, Swagger: /api/docs)
cd backend && npm install && npx prisma generate && npm run start:dev

# 2. Frontend Client (http://localhost:5173)
# Lưu ý: nếu npm báo ERESOLVE do typescript@6 vs typescript-eslint@8, thêm --legacy-peer-deps
cd frontend && npm install --legacy-peer-deps && npm run dev

# 3. Admin Dashboard (http://localhost:5174)
cd dashboard && npm install && npm run dev
```
