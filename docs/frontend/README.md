# Frontend — Client Web Application (`apps/frontend/`)

> Ứng dụng web học từ vựng dành cho người dùng cuối.  
> **URL Local:** `http://localhost:5173` · **API Base:** `VITE_API_URL` (mặc định `http://localhost:1337/api/v1/client`)

---

## 1. Tech Stack

- **Core:** React 19, TypeScript `~5.9.3`, Vite 8
- **Routing:** `react-router-dom@^7.14.0`
- **State & Data Fetching:** Redux Toolkit (`authSlice`) + RTK Query (`apiSlice`)
- **i18n:** `i18next` + `react-i18next` + `i18next-browser-languagedetector` (2 ngôn ngữ: `en`, `vi`, 15 namespaces)
- **UI & Animation:** Plain CSS với CSS custom properties (`index.css`), `lucide-react`
- **Import/Export:** `read-excel-file` + `write-excel-file` (`.xlsx` nạp động qua `src/utils/wordSpreadsheet.ts`), CSV/TSV/TXT & Quizlet/Anki paste import
- **PWA:** Native zero-dependency Web App Manifest (`public/manifest.webmanifest`), Service Worker (`public/sw.js`), bộ icon `180/192/512px` và `src/utils/pwa.ts`
- **Testing:** Vitest 4 + `@testing-library/react` + `jsdom` (`npm test -- --run`)

---

## 2. Cấu trúc thư mục `apps/frontend/src/`

```text
apps/frontend/src/
├── main.tsx                     # Root render (StrictMode, Redux Provider, BrowserRouter, DialogProvider)
├── App.tsx & App.css            # Định tuyến chính, màn hình Dashboard, global modals & maintenance notice
├── index.css                    # Design tokens (:root), global reset, scrollbar, input/select styles
├── i18n.ts                      # Khởi tạo i18next và nạp locale bundles
├── store/
│   ├── index.ts                 # Redux store config
│   ├── authSlice.ts             # Quản lý user, token, refreshToken, localStorage persistence
│   └── apiSlice.ts              # Toàn bộ RTK Query endpoints + baseQueryWithReauth (401/503/5xx)
├── context/
│   ├── DialogContext.tsx        # Global alert/confirm dialog provider
│   └── useCuteDialog.ts         # Hook truy cập showAlert / showConfirm / closeDialog
├── hooks/
│   └── useSound.ts              # Hiệu ứng âm thanh SFX (success, error, click, flip, win, pop)
├── constants/
│   └── wordTypes.ts             # 10 loại từ chuẩn hệ thống (noun, verb, adj, adv, phrasal_verb, ...)
├── types/
│   └── index.ts                 # TypeScript interfaces cho Word, Review, Settings, Stats, Deck, Leaderboard...
├── utils/
│   ├── aiSettings.ts            # Lưu trữ Multi-Provider BYOK AI Key & model (Gemini/OpenAI/Groq/OpenRouter) trên localStorage
│   ├── authUtils.ts             # checkHasSeenGuide / markGuideAsSeenLocal
│   ├── errorUtils.ts            # getApiErrorMessage / getApiErrorPayload
│   ├── extensionUtils.ts        # Nhận diện Chromium desktop, zero-FOB extension detection & đồng bộ 1 chạm
│   ├── pwa.ts                   # Đăng ký Service Worker, lắng nghe beforeinstallprompt & phát hiện nền tảng (iOS/Android/Desktop)
│   ├── pushNotifications.ts     # W3C Web Push (VAPID) subscribe/unsubscribe & phát hiện tên thiết bị/múi giờ
│   ├── serverWake.ts            # Theo dõi cold-start Render cho ServerWakeBanner
│   ├── speech.ts                # Web Speech API (TTS) speakText
│   ├── time.ts                  # formatTimeSpent
│   ├── wordLookup.ts            # Tra từ lai (Hybrid BYOK AI + Free Dictionary + MyMemory EN→VI)
│   ├── wordSpreadsheet.ts       # Đọc/xuất `.xlsx` an toàn (`read-excel-file`/`write-excel-file`) & parser Quizlet/Anki/CSV
│   ├── wordTypeUtils.ts         # CANONICAL_WORD_TYPES & normalizeWordType
│   └── wordUtils.ts             # getTypeLabel (hệ thống + custom word types)
├── locales/
│   ├── en/ & en.ts              # 15 file JSON tiếng Anh (ai_extract, auth, common, dashboard, decks, games, library, nav, notifications, profile, settings, stats, study, welcome, words)
│   └── vi/ & vi.ts              # 15 file JSON tiếng Việt
├── components/                  # UI tái sử dụng: Button, Card, Modal, Dialog, CuteSelect, Navbar, NotificationBell, WordForm, WordImport, AiExtractModal, ExtensionGuideModal, PwaInstallGuideModal, BackButton, Confetti, CountUp, ScrollToTop, SkeletonWordCard
└── views/
    ├── auth/                    # Login, Register, VerifyEmail, ForgotPassword
    ├── guide/                   # WelcomePage (onboarding 4 slides)
    ├── Library.tsx              # Kho từ vựng cá nhân (search, filter, load more, bulk actions, export Excel)
    ├── StudyMode.tsx            # Ôn tập 4 chế độ: Flashcard 3D, Quiz, Writing, Listening
    ├── dashboard/               # DashboardPage (tổng quan học tập, streak, hành động nhanh, gợi ý Chrome Extension có thể tắt, từ gần đây)
    ├── decks/                   # DecksPage & DeckDetailModal (bộ từ vựng chuẩn)
    ├── games/                   # MatchGame (minigame ghép cặp Anh-Việt)
    ├── notifications/           # NotificationsPage (Hộp thư thông báo, lịch nhắc học hàng ngày, bật/tắt Web Push & quản lý thiết bị)
    ├── profile/                 # ProfilePage (hồ sơ, avatar emoji, đổi email OTP 2 bước, quản lý phiên đăng nhập/thiết bị, đổi mật khẩu, xóa tài khoản)
    ├── settings/                # SettingsPage & LanguageSettingsPage (ngôn ngữ, âm thanh, mục tiêu tháng, Multi-Provider BYOK AI Key + Test Connection, Chrome Extension Guide & Sync, cài đặt PWA & PwaInstallGuideModal, custom word types)
    └── stats/                   # StatsPage + styles/ (9 file CSS mô-đun) + components/dashboard/* + components/details/*
```

---

## 3. Danh sách Routes

- **Chưa đăng nhập (`!isAuthenticated`):** `/login`, `/register`, `/forgot`, `/verify-email` (mọi route khác redirect về `/login`).
- **Đã đăng nhập (`isAuthenticated`):**
  - `/welcome` — Onboarding guide (ẩn Navbar)
  - `/dashboard` — Trang chủ tổng quan, streak, action cards, từ gần đây
  - `/library` — Thư viện từ vựng (hỗ trợ `?filter=new|learning|mastered`)
  - `/decks` — Bộ từ vựng tuyển chọn
  - `/study` — Ôn tập SRS 4 chế độ (hỗ trợ `?mode=weak` và `?wordId=<id>`)
  - `/match-game` — Minigame ghép từ
  - `/stats` và các trang chi tiết: `/stats/activity`, `/stats/performance`, `/stats/mastery`, `/stats/focus`, `/stats/types`
  - `/profile`, `/settings`, `/settings/language`, `/notifications`

---

## 4. Lưu ý quan trọng cho Agent khi chỉnh sửa `apps/frontend/`

- **Design system:** Dùng các CSS variables trong `src/index.css` (`--primary`, `--secondary`, `--accent`, `--background`, `--card-bg`, `--text`, `--text-muted`, `--border`). Tránh dùng class Tailwind (dự án `apps/frontend/` **không cài Tailwind CSS**, khác với `apps/dashboard/`).
- **Ghi chú kỹ thuật:**
  - Cài dependency bằng `npm install` (`package-lock.json`); chạy unit test bằng `npm test -- --run` (Vitest).
  - `apiSlice.ts` map `limit: 'all'` thành `200`; backend `BulkImportWordsDto`/`BulkDeleteWordsDto` giới hạn tối đa `100` phần tử/request.
- **Danh sách lỗi & cải thiện:** Xem quy ước và trạng thái backlog tại [`docs/bugs/README.md`](../bugs/README.md) (toàn bộ backlog đợt 2 và audit chức năng đã hoàn tất).
