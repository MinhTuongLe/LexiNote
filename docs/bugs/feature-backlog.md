# Feature Backlog (`docs/bugs/feature-backlog.md`)

Danh sách tính năng đã được nghiên cứu tính khả thi & chi phí, lưu lại để triển khai trong các đợt sau.

---

## 1. `[P2]` `[Missing-Feature]` Nhắc nhở học tập qua Push Notification (Web Push / FCM)

### Đánh giá chi phí & tính khả thi
- **Chi phí:** **\$0 (Miễn phí 100%, không cần gắn thẻ tín dụng).**
  - **Firebase Cloud Messaging (FCM — Spark Plan):** Miễn phí không giới hạn tổng số thông báo gửi đi (Web/Android/iOS), chỉ áp dụng rate limit theo giây. Tuy nhiên nếu dùng thêm Cloud Functions hoặc Firestore thì các dịch vụ phụ đó mới có hạn mức free tier.
  - **Pure Web Push API (chuẩn W3C + VAPID, dùng thư viện Node `web-push`):** Miễn phí 100%, gửi trực tiếp từ NestJS Backend hiện có (`apps/backend`) tới Push Service của Google/Mozilla/Apple mà **không cần tạo Firebase project**, không cần thêm SDK `firebase/messaging` ở frontend, nhẹ bundle và tương thích rất tốt với WebKit/iOS Safari PWA.
- **Khuyến nghị kiến trúc cho LexiNote:**
  - Nếu chỉ tập trung **Web + PWA (Desktop/Android/iOS)** → **Ưu tiên Pure Web Push (VAPID + `web-push`)** tận dụng ngay [sw.js](../../apps/frontend/public/sw.js) và Supabase Postgres đã có.
  - Chỉ cần chuyển sang **FCM** nếu sau này dự án có kế hoạch build app mobile native (Flutter / React Native) cần quản lý đa nền tảng tập trung.

### Ràng buộc kỹ thuật quan trọng cần lưu ý khi triển khai
1. **Render Free Tier (tự ngủ sau 15 phút không có traffic):**
   - Không dùng `@nestjs/schedule` cron chạy nội bộ trong process (sẽ bị bỏ lỡ khi server sleep).
   - **Giải pháp \$0:** Dùng **GitHub Actions scheduled cron** (ví dụ chạy mỗi giờ / khung giờ tối) gọi endpoint nội bộ `POST /api/v1/internal/reminders/dispatch` bảo vệ bằng header bí mật `X-Cron-Secret` (tự đánh thức Render và gửi thông báo cho các user có từ đến hạn ôn `dueCount > 0` trong đúng khung giờ timezone của họ).
2. **iOS Safari PWA (iOS 16.4+):**
   - Chỉ nhận được Push khi người dùng đã cài PWA ra Home Screen (`display: standalone` — đã cấu hình sẵn tại `apps/frontend/public/manifest.webmanifest`). Không cần tài khoản Apple Developer trả phí.
   - `Notification.requestPermission()` bắt buộc gọi từ hành động click trực tiếp của user (nút bật thông báo trong Settings).
   - Mọi sự kiện `push` trong `sw.js` **bắt buộc** gọi `self.registration.showNotification(...)` trong `event.waitUntil(...)` (tránh silent push khiến iOS tự thu hồi quyền push).
3. **Quản lý vòng đời Subscription:**
   - Tự động xóa subscription trong DB khi push service trả về HTTP `404` / `410 Gone`.
   - Không gửi spam: tối đa 1 thông báo/ngày/user, chỉ gửi khi user có từ đến hạn (`dueCount > 0`) hoặc chưa học hôm nay để giữ streak.

### Phạm vi dự kiến khi triển khai
- **Database (`apps/backend/prisma/schema.prisma`):** Thêm model `PushSubscription` (`id`, `userId`, `endpoint` unique, `p256dh`, `auth`, `userAgent`, `createdAt`) và các trường cài đặt nhắc nhở trong `UserSettings` (`reminderEnabled`, `reminderHour`, `timezone`).
- **Backend (`apps/backend/`):**
  - Biến môi trường: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` (hoặc `FIREBASE_SERVICE_ACCOUNT_JSON` nếu chọn FCM).
  - Endpoints: `GET /api/v1/client/notifications/vapid-public-key`, `POST /api/v1/client/notifications/subscribe`, `DELETE /api/v1/client/notifications/subscribe`, `POST /api/v1/client/notifications/test`, và `POST /api/v1/internal/reminders/dispatch`.
- **Frontend (`apps/frontend/`):**
  - Mở rộng `public/sw.js` lắng nghe sự kiện `push` và `notificationclick` (mở thẳng `/study`).
  - Thêm mục **Nhắc nhở học tập (Push Notifications)** trong `SettingsPage.tsx`: bật/tắt, chọn giờ nhắc + tự lấy `Intl.DateTimeFormat().resolvedOptions().timeZone`, nút gửi thử thông báo, và hướng dẫn riêng trên iOS Safari nếu chưa cài PWA.
- **CI/Automation (`.github/workflows/`):** Thêm workflow `study-reminders.yml` chạy lịch `cron` gọi endpoint dispatch (opt-in qua GitHub Secrets).
