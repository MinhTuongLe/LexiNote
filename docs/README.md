# LexiNote Documentation Hub

> Tài liệu trung tâm dành cho **Developers** và **AI Agents** làm việc trên monorepo **LexiNote**.  
> Đọc file này trước khi khám phá hoặc chỉnh sửa mã nguồn để nắm nhanh kiến trúc, ranh giới module, convention và trạng thái hệ thống.

---

## 1. Cấu trúc thư mục `docs/`

```text
docs/
├── README.md                            # File này — điểm vào (entry point) cho Agent & Dev
├── agent-guide.md                       # Onboarding nhanh & quy tắc cốt lõi cho AI Agents / Maintainers
├── release.md                           # Runbook quy trình release, CHANGELOG, verify production & sync nhánh
├── deployment.md                        # Bản đồ hạ tầng Vercel / Render / Supabase, env vars & troubleshooting
├── architecture/
│   ├── overview.md                      # Kiến trúc tổng thể, data model, auth flow, SRS SM-2 & local setup
│   └── diagrams.md                      # Bộ lược đồ Mermaid (Topology, ERD Prisma, Sequence Auth/SRS/OTP, State Moderation)
├── frontend/
│   └── README.md                        # Chi tiết Client Web App (apps/frontend/)
├── backend/
│   └── README.md                        # Chi tiết NestJS + Fastify + Prisma API (apps/backend/)
├── dashboard/
│   └── README.md                        # Chi tiết Admin Dashboard App (apps/dashboard/)
├── extension/
│   └── README.md                        # Chi tiết Chrome Extension MV3 (apps/extension/)
├── bugs/
│   ├── README.md                        # Quy ước log bug, độ ưu tiên (P0-P3) & quy trình dọn task
│   └── frontend-backlog.md              # Backlog tính năng mới (Multi-Provider BYOK)
└── postman/
    ├── README.md                        # Hướng dẫn import & test API qua Postman
    └── LexiNote.postman_collection.json # Collection đầy đủ Client + Dashboard APIs
```

---

## 2. Bản đồ Monorepo nhanh (`apps/`)

| Package | Vai trò | Tech Stack | Lockfile | Local URL / Output | API Base Path | Tài liệu |
| --- | --- | --- | --- | --- | --- | --- |
| `apps/backend/` | REST API, Auth JWT, SRS SM-2, Email, BYOK Gemini AI Extract, Prisma ORM | NestJS 11, Fastify 5, Prisma 7, PostgreSQL | `package-lock.json` (`npm`) | `http://localhost:1337` | `/api/v1/client` & `/api/v1/dashboard` | [docs/backend/README.md](backend/README.md) |
| `apps/frontend/` | Ứng dụng học từ vựng cho người dùng cuối (Client Web) | React 19, Vite 8, TypeScript `~5.9.3`, RTK Query, i18next, Plain CSS, Vitest | `package-lock.json` (`npm`) | `http://localhost:5173` | `/api/v1/client` | [docs/frontend/README.md](frontend/README.md) |
| `apps/dashboard/` | Trang quản trị hệ thống (Admin Dashboard) | React 19, Vite 8, TypeScript `~5.9.3` (`strict`), Tailwind CSS 4, shadcn/Base UI, Recharts, Vitest | `yarn.lock` (`yarn`) | `http://localhost:5174` | `/api/v1/dashboard` | [docs/dashboard/README.md](dashboard/README.md) |
| `apps/extension/` | Tiện ích Chrome MV3 (lưu từ nhanh, AI Extract, mini flashcard) | Manifest V3, React 19, Vite 8, TypeScript (`strict`), Shadow DOM, Vitest | `package-lock.json` (`npm`) | `apps/extension/dist` & `lexinote-extension.zip` | `/api/v1/client` | [docs/extension/README.md](extension/README.md) |

---

## 3. Hướng dẫn nhanh cho AI Agent

1. **Xác định phạm vi (Role Scope):**
   - `apps/frontend/` và `apps/extension/` chỉ giao tiếp với `apps/backend/src/client/` + `apps/backend/src/meta/` (`/api/v1/client`).
   - `apps/dashboard/` chỉ giao tiếp với `apps/backend/src/dashboard/` (`/api/v1/dashboard`, yêu cầu `role = ADMIN`).
   - Không sửa chéo giữa Client và Dashboard nếu user chỉ giao việc cho một phía.
2. **An toàn cơ sở dữ liệu:**
   - Môi trường local có thể đang trỏ tới **Supabase PostgreSQL live**. Tuyệt đối không chạy các lệnh phá hủy dữ liệu (`prisma db push --force-reset`, `migrate reset`).
3. **Render `NODE_ENV=production` Build Safety:**
   - Không chuyển các gói build-time (`@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg`) sang `devDependencies` trong `apps/backend/package.json`. Xem chi tiết tại [docs/deployment.md](deployment.md).
4. **Đồng bộ Extension `.zip`:**
   - Mỗi khi sửa mã nguồn `apps/extension/`, chạy `npm run build:extension` để cập nhật `apps/frontend/public/downloads/lexinote-extension.zip`.
5. **Quy trình Release & Sync Production:**
   - Luôn làm theo [docs/release.md](release.md) khi cập nhật `CHANGELOG.md`, merge vào `main`, kiểm tra Vercel/Render/Supabase và đồng bộ thư mục `dashboard`.
6. **Knowledge Graph (`graphify`):**
   - Backend có đồ thị tri thức tại `apps/backend/graphify-out/`. Xem rule tại `.agents/rules/graphify.md` và cập nhật graph nếu máy có cài CLI `graphify`.
7. **Cập nhật backlog lỗi (`docs/bugs/`):**
   - Khi phát hiện bug mới → ghi vào file tương ứng trong `docs/bugs/`.
   - Khi đã code + test logic (script/unit/e2e) & verify xong → **xóa hẳn** mục đó khỏi backlog (không để lại `[x]`).
