# Chrome Extension — LexiNote Companion (`apps/extension/`)

> Tiện ích Chrome **Manifest V3** miễn phí 100% giúp lưu từ vựng kèm ngữ cảnh, gạch chân từ đã lưu khi đọc báo (opt-in), chạy **Hybrid AI Lookup** & **Multi-Provider BYOK AI Smart Extract** (Gemini, OpenAI, Groq, OpenRouter) và ôn nhanh flashcard ngay trên mọi trang web.  
> **Phân phối:** Đóng gói tự động vào `apps/frontend/public/downloads/lexinote-extension.zip` để người dùng tải 1 click trực tiếp từ ứng dụng web (kèm kiểm tra phiên bản mới tự động qua `web-bridge.ts`).

---

## 1. Tech Stack & Kiến trúc MV3

- **Core:** Chrome Manifest V3 (`v1.1.0`), React 19, TypeScript `~5.9.3` (`strict`), Vite 8, Plain CSS, `lucide-react`, Vitest 5 (`@testing-library/jest-dom/vitest`).
- **Quyền tối thiểu (Privacy-first):** Chỉ yêu cầu `storage`, `contextMenus`, `alarms` — không yêu cầu quyền đọc `tabs`, `history` hay `cookies`.
- **Cấu trúc mã nguồn (`apps/extension/src/`):**
  ```text
  apps/extension/
  ├── public/
  │   ├── manifest.json            # Manifest V3 config v1.1.0 (Alt+L, web-bridge, selection-widget)
  │   └── icons/                   # icon16.png, icon48.png, icon128.png (từ logo LexiNote)
  ├── src/
  │   ├── background/
  │   │   └── service-worker.ts    # JWT/refresh, API calls, saved-word cache (TTL 6h), offline queue, alarms 90 phút, context menu
  │   ├── content/
  │   │   ├── web-bridge.ts        # Chạy tại document_start trên LexiNote Web (zero-FOB detection, update version check & sync 1 chạm)
  │   │   ├── highlighter.ts       # Opt-in Saved-Word Highlighter (TreeWalker + Shadow DOM hover tooltip + phát âm)
  │   │   ├── highlighter.spec.ts  # Unit tests cho bộ highlight DOM & tooltip
  │   │   └── selection-widget.ts  # Floating Quick-Save, Hybrid AI Lookup & AI Extract bọc hoàn toàn trong Shadow DOM
  │   ├── popup/
  │   │   ├── PopupApp.tsx         # Popup 3 tab: Quick Add, Mini Flashcard Review, Settings (Multi-Provider BYOK, Highlighter opt-in, EN/VI, Dark)
  │   │   ├── PopupApp.css
  │   │   ├── PopupApp.spec.tsx
  │   │   └── i18n.ts
  │   └── shared/
  │       ├── apiClient.ts         # HTTP client + auto 401 refresh + Free Dictionary API + MyMemory EN→VI + Hybrid AI Lookup + Multi-Provider BYOK (`X-AI-Api-Key`)
  │       ├── storage.ts           # chrome.storage.local wrappers + pending word queue + saved-word highlight cache (tối đa 600 từ)
  │       ├── textUtils.ts         # classifySelection, extractContextSentence, normalizeWordType
  │       ├── constants.ts
  │       └── types.ts
  └── build-extension.mjs          # Build popup bundle + 3 standalone MV3 scripts (background, web-bridge, selection-widget)
  ```

---

## 2. Cơ chế tích hợp Web ↔ Extension (Không gây phiền người dùng)

1. **Zero-FOB Detection & Tự phát hiện bản cập nhật (`web-bridge.ts` + `extensionUtils.ts`):**
   - Chạy tại `run_at: "document_start"` trên `https://lexi-note.vercel.app/*`, `http://localhost:5173/*`, `http://127.0.0.1:5173/*`.
   - Gắn `document.documentElement.dataset.lexinoteExtension = "<version>"` trước khi React render → Web App tự ẩn banner cài đặt ngay lập tức.
   - Nếu `dataset.lexinoteExtension` cũ hơn `LATEST_EXTENSION_VERSION` của bản `.zip` đang phục vụ trên Web, Dashboard/Settings/`ExtensionGuideModal` sẽ hiện gợi ý cập nhật nhẹ (có thể tắt riêng cho từng phiên bản). Script `scripts/package-extension.mjs` tự động kiểm tra khớp version giữa `manifest.json` và `LATEST_EXTENSION_VERSION`.
2. **Đồng bộ 1 chạm (Account + Multi-Provider BYOK Key):**
   - Người dùng bấm *"Sync Account & AI Key"* trong `ExtensionGuideModal` trên Web → gửi `window.postMessage` (`LEXINOTE_EXTENSION_SYNC_REQUEST`) tới `web-bridge.ts` → chuyển vào `service-worker.ts` lưu vào `chrome.storage.local` (hỗ trợ Gemini, OpenAI, Groq, OpenRouter).
3. **Highlight từ đã lưu khi đọc báo (Opt-in & Thân thiện Render Free Tier):**
   - Mặc định **tắt** (`highlightSavedWords: false`); người dùng bật thủ công trong Popup Settings.
   - Danh sách từ đã lưu (tối đa 600 từ) được cache cục bộ trong `chrome.storage.local` (TTL **6 giờ**, tự cập nhật ngay khi lưu/import từ mới mà không tốn thêm request).
   - Quét DOM an toàn qua `TreeWalker` (bỏ qua `code`, `pre`, `input`, `textarea`, `script`, `contenteditable`), giới hạn 200 highlight/trang, rê chuột mở Shadow DOM tooltip hiển thị IPA, nghĩa tiếng Việt, ví dụ, nút phát âm và link nhảy thẳng sang `/study?wordId=...`. Khi tắt toggle, toàn bộ highlight được gỡ sạch tức thì mà không cần reload trang.
4. **Thân thiện với Render Free Tier:**
   - Badge đếm từ đến hạn (`chrome.action.setBadgeText`) được cache cục bộ, tăng tức thì khi lưu/import từ mới và chỉ sync nền mỗi **90 phút** qua `chrome.alarms`.
   - Khi lưu từ mà Render đang cold-start / mất mạng, từ tự động được đưa vào **Pending Word Queue** cục bộ để không mất dữ liệu và tự đồng bộ lại sau.

---

## 3. Sử dụng không cần API Key & Các giới hạn

| Tính năng | Không có AI API Key | Có BYOK AI API Key (Gemini / OpenAI / Groq / OpenRouter) |
| --- | --- | --- |
| **Bôi đen 1 từ / cụm ngắn → Lưu nhanh** | Đầy đủ: tự bắt câu ngữ cảnh, tra IPA + từ loại + định nghĩa EN qua `api.dictionaryapi.dev` và dịch EN→VI qua `api.mymemory.translated.net` (miễn phí). | **Hybrid AI Lookup:** kết hợp IPA/audio chuẩn từ Free Dictionary với nghĩa tiếng Việt sát ngữ cảnh & câu ví dụ tự nhiên do AI tạo. |
| **Popup Quick Add, Mini Flashcard SRS, Badge Due, Saved-Word Highlighter** | Hoạt động 100% đầy đủ. | Hoạt động 100% đầy đủ. |
| **AI Smart Extract cả đoạn văn** | Fallback sang `GEMINI_API_KEY` server (nếu bật) hoặc bộ trích xuất **Heuristic cục bộ** (tách từ theo quy tắc, nghĩa thô hơn). | Trích xuất bằng **AI Provider** bạn chọn (`Gemini AI`, `OpenAI`, `Groq AI`, `OpenRouter`) hiểu ngữ cảnh, cụm từ/idiom và dịch chuẩn. |

> **Giới hạn free-tier không cần key:** Free Dictionary API hỗ trợ tốt nhất cho từ đơn / cụm ≤ 2 từ tiếng Anh chuẩn; MyMemory free tier giới hạn khoảng ~5.000 ký tự/ngày theo IP và dịch máy cơ bản (người dùng luôn chỉnh sửa lại được trước khi lưu).

---

## 4. Lệnh Build, Test & Đóng gói `.zip`

```bash
# Kiểm tra ESLint + Vitest
npm run lint:extension && npm run test:extension

# Build MV3 vào apps/extension/dist/ và đóng gói vào apps/frontend/public/downloads/lexinote-extension.zip
npm run build:extension
```

### Cài thử hoặc cập nhật trên máy local (Chrome / Edge / Brave)
1. Chạy `npm run build:extension` (hoặc tải `lexinote-extension.zip` từ Web App).
2. Giải nén vào thư mục cố định (nếu cập nhật, giải nén đè vào thư mục cũ).
3. Mở `chrome://extensions`, bật **Developer mode**.
4. Bấm **Load unpacked** (lần đầu) hoặc nút **Reload** (khi cập nhật) trên thẻ LexiNote Extension.
