# Admin Dashboard (`dashboard/`)

> Cổng quản trị hệ thống dành cho quản trị viên (`role = ADMIN`).  
> **URL Local:** `http://localhost:5174` · **API Base:** `VITE_API_URL` (mặc định `http://localhost:1337/api/v1/dashboard`)

---

## 1. Tech Stack

- **Core:** React 19, TypeScript `~5.9.3`, Vite 8
- **UI & Styling:** Tailwind CSS 4 (`@tailwindcss/postcss`), `shadcn` + `@base-ui/react`, `lucide-react`, `recharts`
- **State & Data Fetching:** Redux Toolkit + **RTK Query** (`src/store/api/dashboardApi.ts`)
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
└── lib/, utils/, test/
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

- Khác với `frontend/` (dùng Plain CSS), `dashboard/` dùng **Tailwind CSS 4 + shadcn/Base UI + RTK Query** và toàn bộ giao diện quản trị sử dụng tiếng Anh.
- Toàn bộ 13 lỗi E2E Dashboard trước đó (`DASH-BUG-01` → `DASH-BUG-13`) và backlog đợt 1 đã được xử lý ở PR #54 (`7880665`).
- **Danh sách lỗi & cải thiện:** Xem quy ước và trạng thái backlog tại [`docs/bugs/README.md`](../bugs/README.md) (toàn bộ backlog đợt 2 đã hoàn tất).
