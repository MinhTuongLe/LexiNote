# Chrome Extension — LexiNote Companion (`apps/extension/`)

> Tiện ích Chrome **Manifest V3** miễn phí 100% giúp lưu từ vựng kèm ngữ cảnh, chạy AI Smart Extract (BYOK Gemini) và ôn nhanh flashcard ngay trên mọi trang web.  
> **Phân phối:** Đóng gói tự động vào `apps/frontend/public/downloads/lexinote-extension.zip` để người dùng tải 1 click trực tiếp từ ứng dụng web.

---

## 1. Tech Stack & Kiến trúc MV3

- **Core:** Chrome Manifest V3, React 19, TypeScript `~5.9.3` (`strict`), Vite 8, Plain CSS, `lucide-react`, Vitest 4.
- **Quyền tối thiểu (Privacy-first):** Chỉ yêu cầu `storage`, `contextMenus`, `alarms` — không yêu cầu quyền đọc `tabs`, `history` hay `cookies`.
- **Cấu trúc mã nguồn (`apps/extension/src/`):**
  ```text
  apps/extension/
  ├── public/
  │   ├── manifest.json            # Manifest V3 config (commands Alt+L, web-bridge, selection-widget)
  │   └── icons/                   # icon16.png, icon48.png, icon128.png (từ logo LexiNote)
  ├── src/
  │   ├── background/
  │   │   └── service-worker.ts    # Quản lý JWT/refresh, API calls, queue offline, alarms 90 phút, context menu
  │   ├── content/
  │   │   ├── web-bridge.ts        # Chạy tại document_start trên LexiNote Web (zero-FOB detection + đồng bộ 1 chạm)
  │   │   └── selection-widget.ts  # Floating Quick-Save & AI Extract bọc hoàn toàn trong Shadow DOM
  │   ├── popup/
  │   │   ├── PopupApp.tsx         # Popup 3 tab: Quick Add, Mini Flashcard Review, Settings (BYOK, EN/VI, Dark)
  │   │   ├── PopupApp.css
  │   │   ├── PopupApp.spec.tsx
  │   │   └── i18n.ts
  │   └── shared/
  │       ├── apiClient.ts         # HTTP client + auto 401 refresh + Free Dictionary API + auto dịch EN→VI (MyMemory) + BYOK X-Gemini-Api-Key
  │       ├── storage.ts           # chrome.storage.local wrappers + pending word queue (chống cold-start Render)
  │       ├── textUtils.ts         # classifySelection, extractContextSentence, normalizeWordType
  │       ├── constants.ts
  │       └── types.ts
  └── build-extension.mjs          # Build popup bundle + 3 standalone MV3 scripts (background, web-bridge, selection-widget)
  ```

---

## 2. Cơ chế tích hợp Web ↔ Extension (Không gây phiền người dùng)

1. **Zero-FOB Detection (`web-bridge.ts`):**
   - Chạy tại `run_at: "document_start"` trên `https://lexi-note.vercel.app/*`, `http://localhost:5173/*`, `http://127.0.0.1:5173/*`.
   - Gắn `document.documentElement.dataset.lexinoteExtension = "<version>"` trước khi React render → Web App tự ẩn mọi banner gợi ý cài đặt ngay lập tức (không bị nháy banner) và hoạt động cho cả bản `Load unpacked` lẫn Chrome Web Store.
2. **Đồng bộ 1 chạm (Account + BYOK Gemini Key):**
   - Người dùng bấm *"Sync Account & Gemini Key"* trong `ExtensionGuideModal` trên Web → gửi `window.postMessage` (`LEXINOTE_EXTENSION_SYNC_REQUEST`) tới `web-bridge.ts` → chuyển vào `service-worker.ts` lưu vào `chrome.storage.local`.
3. **Thân thiện với Render Free Tier:**
   - Badge đếm từ đến hạn (`chrome.action.setBadgeText`) được cache cục bộ, tăng tức thì khi lưu/import từ mới và chỉ sync nền mỗi **90 phút** qua `chrome.alarms` (không polling dày).
   - Khi lưu từ mà Render đang cold-start / mất mạng, từ tự động được đưa vào **Pending Word Queue** cục bộ để không mất dữ liệu và tự đồng bộ lại sau.

---

## 3. Sử dụng không cần API Key & Các giới hạn

| Tính năng | Không có Gemini API Key | Có BYOK Gemini API Key |
| --- | --- | --- |
| **Bôi đen 1 từ / cụm ngắn → Lưu nhanh** | Hoạt động đầy đủ: tự bắt câu ngữ cảnh, tra IPA + từ loại + định nghĩa EN qua `api.dictionaryapi.dev` và tự dịch EN→VI qua `api.mymemory.translated.net` (miễn phí). | Tương tự + sẵn sàng cho AI Extract ngữ cảnh sâu. |
| **Popup Quick Add, Mini Flashcard SRS, Badge Due** | Hoạt động 100% đầy đủ. | Hoạt động 100% đầy đủ. |
| **AI Smart Extract cả đoạn văn** | Fallback sang `GEMINI_API_KEY` server (nếu bật) hoặc bộ trích xuất **Heuristic cục bộ** (chỉ tách từ đơn theo quy tắc, nghĩa thô hơn). | Trích xuất bằng **Gemini AI** (hiểu ngữ cảnh, cụm từ/idiom, dịch nghĩa tiếng Việt chuẩn xác, hiện badge `Gemini AI`). |

> **Giới hạn free-tier không cần key:** Free Dictionary API hỗ trợ tốt nhất cho từ đơn / cụm ≤ 2 từ tiếng Anh chuẩn; MyMemory free tier giới hạn khoảng ~5.000 ký tự/ngày theo IP và dịch máy cơ bản (người dùng luôn chỉnh sửa lại được trước khi lưu).

---

## 4. Lệnh Build, Test & Đóng gói `.zip`

```bash
# Kiểm tra ESLint + Vitest
npm run lint:extension && npm run test:extension

# Build MV3 vào apps/extension/dist/ và đóng gói vào apps/frontend/public/downloads/lexinote-extension.zip
npm run build:extension
```

### Cài thử trên máy local (Chrome / Edge / Brave)
1. Chạy `npm run build:extension`.
2. Mở `chrome://extensions`, bật **Developer mode**.
3. Chọn **Load unpacked** → trỏ tới thư mục `apps/extension/dist`.
