# Admin Dashboard (`dashboard/`)

> Cổng quản trị hệ thống dành cho quản trị viên (`role = ADMIN`).  
> **URL Local:** `http://localhost:5174` · **API Base:** `VITE_API_URL` (mặc định `http://localhost:1337/api/v1/dashboard`)

---

## 1. Tech Stack

- **Core:** React 19, TypeScript `~6.0.2`, Vite 8
- **UI & Styling:** Tailwind CSS 4 (`@tailwindcss/postcss`), `shadcn` + `@base-ui/react`, `lucide-react`, `recharts`
- **State & Data Fetching:** Redux Toolkit + **RTK Query** (`src/store/api/dashboardApi.ts`). *(Lưu ý: `axios`, `@tanstack/react-query`, `src/services/api.ts` và `src/context/AuthContext.tsx` là mã legacy còn sót, không còn dùng trong runtime)*
- **Testing:** Vitest 4 + `@testing-library/react` + `jsdom` (`npm test`)

---

## 2. Cấu trúc thư mục `dashboard/src/`

```text
dashboard/src/
├── App.tsx                    # Router & ProtectedRoute (kiểm tra auth từ Redux store)
├── layout/                    # AdminLayout (sidebar, topbar, quick search Cmd/Ctrl+K)
├── pages/
│   ├── LoginPage              # Đăng nhập Admin
│   ├── OverviewPage/          # Tổng quan hệ thống, biểu đồ tăng trưởng, word clusters
│   ├── UserManagementPage/    # Quản lý người dùng, ban/unban, reset password, xuất CSV
│   ├── WordLibraryPage/       # Duyệt toàn bộ từ vựng người dùng, xuất CSV theo owner
│   ├── DeckManagementPage/    # Tạo/sửa/quản lý Curated Decks
│   ├── ModerationPage/        # Kiểm duyệt nội dung bị gắn cờ
│   ├── AuditLogPage/          # Nhật ký hoạt động quản trị
│   ├── TrashPage/             # Khôi phục / xóa vĩnh viễn bản ghi trong Archive
│   ├── SystemConfigPage/      # Cấu hình hệ thống (maintenance mode, rate limit, CORS, backup)
│   ├── ProfilePage            # Hồ sơ admin
│   └── SettingsPage           # Tùy chỉnh giao diện quản trị
├── components/                # common/ (PageHeader, EmailPreviewModal...) & ui/ (shadcn primitives, skeletons)
├── store/                     # Redux store, api/ & slices/
├── services/                  # Axios clients & API wrappers
└── context/, lib/, utils/, test/
```

---

## 3. Routes chính

- `/login` — Đăng nhập tài khoản `ADMIN`
- `/dashboard` — `OverviewPage` (index)
- `/dashboard/users` — `UserManagementPage`
- `/dashboard/words` — `WordLibraryPage`
- `/dashboard/decks` — `DeckManagementPage`
- `/dashboard/moderation` — `ModerationPage`
- `/dashboard/audit` — `AuditLogPage`
- `/dashboard/trash` — `TrashPage`
- `/dashboard/config` — `SystemConfigPage`
- `/dashboard/profile` & `/dashboard/settings`

---

## 4. Lưu ý cho AI Agent

- Khác với `frontend/` (dùng Plain CSS), `dashboard/` dùng **Tailwind CSS 4 + shadcn/Base UI + RTK Query** và giao diện chính bằng tiếng Anh (hiện còn một số chuỗi tiếng Việt lẫn lộn đã được log).
- Toàn bộ 13 lỗi từ đợt kiểm thử E2E Dashboard trước đó (`DASH-BUG-01` → `DASH-BUG-13`) đã được khắc phục. Danh sách rà soát chi tiết các lỗi logic, UI-only và tính năng quản trị còn thiếu hiện được theo dõi tại [docs/bugs/dashboard-backlog.md](../bugs/dashboard-backlog.md).
