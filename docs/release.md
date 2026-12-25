# 🚀 Quy trình Release & Đồng bộ Production (`docs/release.md`)

Tài liệu này mô tả **quy trình release chuẩn** của monorepo **LexiNote** để mọi Developer và AI Agent thực hiện nhất quán, tránh nhầm lẫn về versioning, CI/PAT, Render build hay thứ tự đồng bộ nhánh.

---

## 1. Quy ước Versioning & `CHANGELOG.md`

- **Không tự ý gắn git tag SemVer (`v1.0.0`, `v2.0.0`...) hay bump `version` trong `package.json`** trừ khi chủ repo yêu cầu tường minh.
- **Format chuẩn của `CHANGELOG.md`:** phân đợt theo **chủ đề + khoảng ngày** (Keep a Changelog):
  - Mục mới nhất ở đầu file dùng tiêu đề:
    ```markdown
    ## 🚀 [Released / Latest] — YYYY-MM-DD to YYYY-MM-DD
    ```
  - **Mốc ngày bắt đầu** của đợt release mới luôn tính từ **ngày ngay sau ngày kết thúc của đợt release trước đó** trong `CHANGELOG.md` (ví dụ: đợt trước kết thúc `2026-11-29` → đợt mới tính từ `2026-11-30` đến ngày release hiện tại).
  - Đổi tiêu đề của đợt `[Released / Latest]` cũ thành tiêu đề chủ đề cụ thể (ví dụ `## 🧹 [Docs Hub, Dashboard Overhaul & Client Polish] — 2026-11-28 to 2026-11-29`).
  - Gom thay đổi vào 4 nhóm chuẩn: `### ✨ Added`, `### 🔧 Changed`, `### 🐛 Fixed`, `### 🗑️ Removed`.

---

## 2. Checklist bắt buộc trước khi Release (trên nhánh `client`)

1. **Dọn backlog (`docs/bugs/`):**
   - Mọi task đã code + test logic (unit/script/e2e) + verify UI phải được **xóa hẳn** khỏi backlog (không để lại `[x]`).
   - Nếu file backlog trống hoàn toàn → xóa file đó và cập nhật [docs/bugs/README.md](bugs/README.md).
2. **Đồng bộ tài liệu & Postman:**
   - Cập nhật [CHANGELOG.md](../CHANGELOG.md).
   - Nếu có thêm/xóa/sửa endpoint hoặc DTO → cập nhật [docs/postman/LexiNote.postman_collection.json](postman/LexiNote.postman_collection.json) và [docs/backend/README.md](backend/README.md).
3. **Kiểm tra bẫy Render `NODE_ENV=production`:**
   - Render chạy `npm install` với `NODE_ENV=production` (bỏ qua `devDependencies`), sau đó chạy `npm run build:prod` (`npx prisma migrate deploy && npx nest build`).
   - **Bắt buộc giữ** `@nestjs/cli`, `typescript`, `prisma`, `@types/node`, `@types/bcryptjs`, `@types/nodemailer`, `@types/passport-jwt`, `@types/pg` trong `dependencies` của `backend/package.json` và đồng bộ `backend/package-lock.json` (`npm --prefix backend install --package-lock-only`).
4. **Cảnh báo GitHub PAT (`workflow` scope):**
   - PAT mặc định trên máy dev thường **không có scope `workflow`**. Mọi commit sửa file trong `.github/workflows/*` sẽ bị GitHub từ chối push (`refusing to allow a Personal Access Token to create or update workflow ... without workflow scope`).
   - Nếu cần cập nhật `.github/workflows/ci.yml`, thực hiện trực tiếp trên **GitHub Web UI** hoặc dùng token/SSH có quyền `workflow` — **không trộn sửa `.github/workflows/*` vào commit release thường**.
5. **Chạy đủ Quality Gate cho cả 3 package:**
   ```bash
   # Backend
   npm --prefix backend run lint:check && npm --prefix backend test && npm --prefix backend run test:e2e && npm --prefix backend run build

   # Dashboard (dùng yarn.lock)
   npm --prefix dashboard run lint && npm --prefix dashboard test -- --run && npm --prefix dashboard run build

   # Frontend (dùng package-lock.json)
   npm --prefix frontend run lint && npm --prefix frontend test -- --run && npm --prefix frontend run build
   ```
   - Nếu có thay đổi UI ở `frontend/` hoặc `dashboard/`, phải verify trực tiếp trên trình duyệt (0 console error, 0 network error, 0 horizontal overflow trên desktop `1280×800` & mobile `390×844`).

---

## 3. Merge & Push lên `main`

Làm việc từ nhánh `client`, sau đó merge vào `main` rồi quay lại `client`:

```bash
# 1. Commit các file release trên nhánh client
git add -A
git commit -m "chore(release): update changelog (YYYY-MM-DD to YYYY-MM-DD) and docs"

# 2. Cập nhật main từ origin/main và merge client vào main
git fetch origin main
git checkout main
git merge --ff-only origin/main
git merge --no-ff client -m "chore(release): merge client into main (YYYY-MM-DD)"

# 3. Quay lại nhánh client và push cả 2 nhánh
git checkout client
git push origin client main
```

---

## 4. Kiểm chứng 4 hệ thống Production sau khi Push

**Không đồng bộ nhánh `dashboard` local cho đến khi cả 4 hạng mục dưới đây đều XANH** cho đúng commit SHA mới nhất trên `main`:

| # | Dịch vụ | URL / Kênh kiểm tra | Tiêu chí PASS |
| :-: | --- | --- | --- |
| 1 | **Vercel Frontend** | `https://lexi-note.vercel.app` & GitHub status `Vercel – lexi-note` | Status `success` (`Deployment has completed`) & HTTP `200` |
| 2 | **Vercel Dashboard** | `https://lexi-note-dashboard.vercel.app` & GitHub status `Vercel – lexi-note-dashboard` | Status `success` (`Deployment has completed`) & HTTP `200` |
| 3 | **Render Backend** | `https://lexinote-9dk0.onrender.com/api/v1/client` | HTTP `200` `{"status":"ok",...}` + **route mới/đã đổi hoạt động đúng** (xác nhận Render đã swap container mới, không còn chạy bản cũ) |
| 4 | **Supabase DB** | Render build log `npx prisma migrate deploy` + probe `POST /api/v1/client/auth/login` (email không tồn tại) | Không còn migration pending & endpoint truy vấn Prisma trả đúng HTTP `401` (không phải `500`) |

### Lệnh kiểm tra nhanh 4 dịch vụ từ terminal
Chạy script kiểm tra tự động đã tích hợp sẵn trong repo (mặc định đọc commit `origin/main` mới nhất, hoặc truyền `<MAIN_SHA>` tùy chọn):

```bash
node scripts/check-production.mjs
# hoặc chỉ định cụ thể commit SHA:
node scripts/check-production.mjs <MAIN_SHA>
```

Script sẽ trả về exit code `0` khi và chỉ khi cả **Vercel Frontend**, **Vercel Dashboard**, **Render Backend** và **Supabase DB** đều PASS.

---

## 5. Đồng bộ sang bản làm việc `dashboard` trên máy local

Chỉ chạy sau khi **bước 4 đã PASS 100%**:

```bash
git -C /mnt/data/Workspace/Personal/Lexi_Note/dashboard/LexiNote status -sb
git -C /mnt/data/Workspace/Personal/Lexi_Note/dashboard/LexiNote fetch origin main
git -C /mnt/data/Workspace/Personal/Lexi_Note/dashboard/LexiNote pull origin main
```

- Đảm bảo working tree ở thư mục `dashboard` sạch trước khi pull.
- Nếu cần đẩy luôn nhánh `dashboard` lên remote, chỉ push khi chủ repo yêu cầu.
