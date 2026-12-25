# LexiNote Documentation Hub

> Tài liệu trung tâm dành cho **Developers** và **AI Agents** làm việc trên monorepo **LexiNote**.  
> Đọc file này trước khi khám phá hoặc chỉnh sửa mã nguồn để nắm nhanh kiến trúc, ranh giới module, convention và danh sách lỗi đang mở.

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
│   └── README.md                        # Chi tiết Client Web App (frontend/)
├── backend/
│   └── README.md                        # Chi tiết NestJS + Fastify + Prisma API (backend/)
├── dashboard/
│   └── README.md                        # Chi tiết Admin Dashboard App (dashboard/)
├── bugs/
│   ├── README.md                        # Quy ước log bug, độ ưu tiên (P0-P3) & quy trình dọn task
│   └── frontend-backlog.md              # Backlog tính năng mới phía Client Web (BYOK Gemini API Key)
└── postman/
    ├── README.md                        # Hướng dẫn import & test API qua Postman
    └── LexiNote.postman_collection.json # Collection đầy đủ Client + Dashboard APIs
```

---

## 2. Bản đồ Monorepo nhanh

| Package | Vai trò | Tech Stack | Lockfile | Local URL | API Base Path | Tài liệu |
| --- | --- | --- | --- | --- | --- | --- |
| `backend/` | REST API, Auth JWT, SRS SM-2, Email, Gemini AI Extract, Prisma ORM | NestJS 11, Fastify 5, Prisma 7, PostgreSQL | `package-lock.json` (`npm`) | `http://localhost:1337` | `/api/v1/client` & `/api/v1/dashboard` | [docs/backend/README.md](backend/README.md) |
| `frontend/` | Ứng dụng học từ vựng cho người dùng cuối (Client Web) | React 19, Vite 8, TypeScript `~5.9.3`, RTK Query, i18next, Plain CSS, Vitest | `package-lock.json` (`npm`) | `http://localhost:5173` | `/api/v1/client` | [docs/frontend/README.md](frontend/README.md) |
| `dashboard/` | Trang quản trị hệ thống (Admin Dashboard) | React 19, Vite 8, TypeScript `~5.9.3` (`strict`), Tailwind CSS 4, shadcn/Base UI, Recharts, Vitest | `yarn.lock` (`yarn`) | `http://localhost:5174` | `/api/v1/dashboard` | [docs/dashboard/README.md](dashboard/README.md) |

---

## 3. Hướng dẫn nhanh cho AI Agent

1. **Xác định phạm vi (Role Scope):**
   - `frontend/` chỉ giao tiếp với `backend/src/client/` + `backend/src/meta/` (`/api/v1/client`).
   - `dashboard/` chỉ giao tiếp với `backend/src/dashboard/` (`/api/v1/dashboard`, yêu cầu `role = ADMIN`).
   - Không sửa chéo giữa Client và Dashboard nếu user chỉ giao việc cho một phía.
2. **An toàn cơ sở dữ liệu:**
   - Môi trường local có thể đang trỏ tới **Supabase PostgreSQL live**. Tuyệt đối không chạy các lệnh phá hủy dữ liệu (`prisma db push --force-reset`, `migrate reset`).
3. **Render `NODE_ENV=production` Build Safety:**
   - Không chuyển các gói build-time (`@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg`) sang `devDependencies` trong `backend/package.json`. Xem chi tiết tại [docs/deployment.md](deployment.md).
4. **Quy trình Release & Sync Production:**
   - Luôn làm theo [docs/release.md](release.md) khi cập nhật `CHANGELOG.md`, merge `client` → `main`, kiểm tra Vercel/Render/Supabase và đồng bộ thư mục `dashboard`.
5. **Knowledge Graph (`graphify`):**
   - Backend có đồ thị tri thức tại `backend/graphify-out/`. Xem rule tại `.agents/rules/graphify.md` và cập nhật graph nếu máy có cài CLI `graphify`.
6. **Cập nhật backlog lỗi (`docs/bugs/`):**
   - Khi phát hiện bug mới → ghi vào file tương ứng trong `docs/bugs/`.
   - Khi đã code + test logic (script/unit/e2e) & verify xong → **xóa hẳn** mục đó khỏi backlog (không để lại `[x]`) để backlog luôn gọn và phản ánh đúng các việc chưa làm.
