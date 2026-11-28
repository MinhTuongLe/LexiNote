# Frontend — Client Web Application (`frontend/`)

> Ứng dụng web học từ vựng dành cho người dùng cuối.  
> **URL Local:** `http://localhost:5173` · **API Base:** `VITE_API_URL` (mặc định `http://localhost:1337/api/v1/client`)

---

## 1. Tech Stack

- **Core:** React 19, TypeScript `~6.0.2`, Vite 8
- **Routing:** `react-router-dom@^7.14.0`
- **State & Data Fetching:** Redux Toolkit (`authSlice`) + RTK Query (`apiSlice`)
- **i18n:** `i18next` + `react-i18next` + `i18next-browser-languagedetector` (2 ngôn ngữ: `en`, `vi`, 12 namespaces)
- **UI & Animation:** Plain CSS với CSS custom properties (`index.css`), `lucide-react`, `framer-motion` (cho `Button`/`Card`)
- **Import/Export:** `xlsx` (CSV/Excel)

---

## 2. Cấu trúc thư mục `frontend/src/`

```text
frontend/src/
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
│   ├── authUtils.ts             # checkHasSeenGuide / markGuideAsSeenLocal
│   ├── errorUtils.ts            # getApiErrorMessage / getApiErrorPayload
│   ├── speech.ts                # Web Speech API (TTS) speakText
│   ├── time.ts                  # formatTimeSpent
│   ├── wordTypeUtils.ts         # CANONICAL_WORD_TYPES & normalizeWordType
│   └── wordUtils.ts             # getTypeLabel (hệ thống + custom word types)
├── locales/
│   ├── en/ & en.ts              # 12 file JSON tiếng Anh (auth, common, dashboard, games, library, nav, profile, settings, stats, study, welcome, words)
│   └── vi/ & vi.ts              # 12 file JSON tiếng Việt
├── components/                  # UI tái sử dụng: Button, Card, Modal, Dialog, CuteSelect, Navbar, WordForm, WordImport, AiExtractModal, BackButton, Confetti, CountUp, ScrollToTop, SkeletonWordCard
└── views/
    ├── auth/                    # Login, Register, VerifyEmail, ForgotPassword
    ├── guide/                   # WelcomePage (onboarding 4 slides)
    ├── Library.tsx              # Kho từ vựng cá nhân (search, filter, load more, bulk actions, export Excel)
    ├── StudyMode.tsx            # Ôn tập 4 chế độ: Flashcard 3D, Quiz, Writing, Listening
    ├── decks/                   # DecksPage & DeckDetailModal (bộ từ vựng chuẩn)
    ├── games/                   # MatchGame (minigame ghép cặp Anh-Việt)
    ├── profile/                 # ProfilePage (hồ sơ, đổi avatar emoji, đổi mật khẩu, xóa tài khoản)
    ├── settings/                # SettingsPage & LanguageSettingsPage (ngôn ngữ, âm thanh, mục tiêu tháng, custom word types)
    └── stats/                   # StatsPage + components/dashboard/* + components/details/*
```

---

## 3. Danh sách Routes

- **Chưa đăng nhập (`!isAuthenticated`):** `/login`, `/register`, `/forgot`, `/verify-email` (mọi route khác redirect về `/login`).
- **Đã đăng nhập (`isAuthenticated`):**
  - `/welcome` — Onboarding guide (ẩn Navbar)
  - `/dashboard` — Trang chủ tổng quan, streak, action cards, từ gần đây
  - `/library` — Thư viện từ vựng (hỗ trợ `?filter=new|learning|mastered`)
  - `/decks` — Bộ từ vựng tuyển chọn
  - `/study` — Ôn tập SRS 4 chế độ
  - `/match-game` — Minigame ghép từ
  - `/stats` và các trang chi tiết: `/stats/activity`, `/stats/performance`, `/stats/mastery`, `/stats/focus`, `/stats/types`
  - `/profile`, `/settings`, `/settings/language`

---

## 4. Lưu ý quan trọng cho Agent khi chỉnh sửa `frontend/`

- **Design system:** Dùng các CSS variables trong `src/index.css` (`--primary`, `--secondary`, `--accent`, `--background`, `--card-bg`, `--text`, `--text-muted`, `--border`). Tránh dùng class Tailwind (dự án `frontend/` **không cài Tailwind CSS**, khác với `dashboard/`).
- **Quirks kỹ thuật cần biết:**
  - `package.json` có xung đột peer dependency `typescript@~6.0.2` vs `typescript-eslint@^8.56.1` → khi chạy npm install cần `--legacy-peer-deps`.
  - Đã có các file `*.spec.ts(x)` và `src/test/setup.ts` nhưng `vitest` & script `test` chưa được cài trong `frontend/package.json`.
  - `apiSlice.ts` hiện ép `limit: 'all'` thành `100`; backend `BulkImportWordsDto`/`BulkDeleteWordsDto` giới hạn tối đa `100` phần tử/request.
- **Danh sách lỗi & cải thiện đang mở:** Xem chi tiết tại [`docs/bugs/frontend-backlog.md`](../bugs/frontend-backlog.md) và [`docs/bugs/frontend-functionality-audit.md`](../bugs/frontend-functionality-audit.md).
