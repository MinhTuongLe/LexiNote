# 📝 Changelog

All notable changes to the **LexiNote** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to Semantic Versioning as it matures.

---

## [Unreleased]

### ✨ Added
- **Notifications Center & Free Web Push Study Reminders (`apps/backend/`, `apps/frontend/`, `.github/workflows/`)** — Added an In-App Notifications Center (`NotificationBell` dropdown on `Navbar` + `/notifications` page with Inbox filters, mark read/clear, daily reminder schedule & timezone preferences, and registered push device management) backed by Prisma models `Notification` & `PushSubscription` (`20261227000000_notifications_and_push_subscriptions` with Supabase RLS hardening), zero-cost W3C Web Push via `web-push@4.0.0` (VAPID, automatic `410 Gone` cleanup), `sw.js` `push`/`notificationclick` handlers compatible with iOS Safari PWA, `X-Cron-Secret`-protected hourly dispatch endpoint (`POST /api/v1/client/notifications/dispatch`), and `.github/workflows/study-reminders.yml` for Render Free Tier wake-and-dispatch; cleared completed task from `docs/bugs/`.
- **Chrome Extension v1.1.0: Saved-Word Highlighter (Opt-in) & Web Update Detection (`apps/extension/`, `apps/frontend/`, `scripts/`)** — Added an opt-in **Highlight saved words while reading** toggle in Extension Popup Settings backed by a Render-friendly `chrome.storage.local` gloss cache (up to 600 words, 6-hour TTL, instant local upsert on save/import) and a safe `TreeWalker` DOM highlighter (`highlighter.ts`) with a Shadow DOM hover tooltip (IPA, Vietnamese meaning, example, TTS pronunciation, and `/study?wordId=` shortcut) plus instant DOM cleanup on toggle-off. Added automatic outdated-extension version detection on Web (`compareSemver`, `isExtensionUpdateAvailable`, per-version dismissible Dashboard banner, Settings badge, and `ExtensionGuideModal` upgrade notice) with version parity verification in `scripts/package-extension.mjs` and synced `manifest.json` & `docs/extension/README.md`.
- **Quizlet & Anki Paste Import (`apps/frontend/`)** — Added a dedicated **Quizlet / Anki** tab in `WordImport` with auto/manual term & card separators (`Tab`, ` - `, `,`, `;`, blank line), order swapping (`Meaning → Word`), automatic Anki export header (`#separator`, `#html`, `#notetype`, ...) & HTML tag stripping, 1-click sample insert, `.tsv`/`.txt` file upload support, sticky modal action bar preventing viewport clipping, EN singular/plural copy (`1 word` vs `N words`), EN/VI translations, and unit/component tests (`wordSpreadsheet.spec.ts`, `WordImport.spec.tsx`).
- **Installable Web App / PWA & Non-Intrusive Install Guide (`apps/frontend/`)** — Added native zero-dependency PWA support (`public/manifest.webmanifest`, `180x180`/`192x192`/`512x512` icons, `public/sw.js` with network-first navigation + safe static asset caching excluding `/api/*` and `/downloads/*`, `vercel.json` cache headers, `src/utils/pwa.ts` with iOS/iPadOS/in-app browser/Android/Desktop detection, Settings Install App card, and an intent-only cross-platform `PwaInstallGuideModal` with visual iOS Home Screen & Push setup steps, 1-tap Copy Link for iOS in-app browsers, and zero auto-popups).

### 🔒 Security & Maintenance
- **Replaced vulnerable `xlsx` (`apps/frontend/`)** — Migrated `.xlsx` import/export in `WordImport.tsx` and `Library.tsx` to lazy-loaded `read-excel-file` (`universal-single-thread`) and `write-excel-file` (`browser`) via `src/utils/wordSpreadsheet.ts` with real round-trip `.xlsx` tests, bringing `apps/frontend` to **0 `npm audit` vulnerabilities**.
- **Patched Backend Prisma 7 transitive advisories (`apps/backend/`)** — Added targeted `overrides` (`effect@^3.22.6`, `mysql2@^3.27.0`) regenerated with npm 10 while staying on stable `prisma@7.10.1` (`@prisma/client` / `@prisma/adapter-pg` latest), bringing `apps/backend` (`--omit=dev`) to **0 vulnerabilities** without breaking `prisma migrate deploy`.

---

## 🚀 [Released / Latest] — 2026-12-26 (Monorepo `apps/`, BYOK Gemini & Chrome Extension MV3)

### ✨ Added
- **Multi-Provider BYOK AI Extraction & Key Connectivity Test (`apps/backend/`, `apps/frontend/`, `apps/extension/`)** — Extended personal BYOK AI configuration to support **Google Gemini**, **OpenAI** (`gpt-4o-mini`, `gpt-4.1-mini`, `gpt-4.1-nano`), **Groq** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, `qwen/qwen3-32b`), and **OpenRouter** (`openrouter/free`, Llama 3.3 70B free, Gemini 2.0 Flash Exp free, GPT-4o mini). Added `provider` + strict per-provider model DTO validation, `X-AI-Api-Key` header (with full backward compatibility for `X-Gemini-Api-Key`), `POST /api/v1/client/words/ai-test` + inline **Test Connection** button in Settings with latency & rejection diagnostics, isolated per-provider key/model storage in `localStorage` & `chrome.storage.local`, dynamic provider badges (`Gemini AI`, `OpenAI`, `Groq AI`, `OpenRouter`, `Heuristic`), 1-click `web-bridge` sync, full EN/VI i18n parity, and unit + Fastify E2E tests; cleared the completed `docs/bugs/frontend-backlog.md`.
- **Smart Dictionary Auto-Fill (Hybrid BYOK AI + Free Dictionary) & Audio Preview (`apps/backend/`, `apps/frontend/`, `apps/extension/`)** — Added `POST /api/v1/client/words/ai-lookup` for natural, context-tailored Vietnamese meanings, examples, synonyms, and antonyms via the user's BYOK AI key (`gemini`, `openai`, `groq`, `openrouter`), seamlessly merged with Free Dictionary API (authentic IPA + MP3 audio with inline preview button) and MyMemory EN→VI fallback when keyless on both Web `WordForm` and Chrome Extension selection quick-save.
- **Render Free Tier Cold-Start UX (`apps/frontend/`)** — Added slow-request tracking (`serverWake.ts`), safe single auto-retry for idempotent `GET` requests on transient `FETCH_ERROR` / `502` / `504` responses, and a non-intrusive dismissible `ServerWakeBanner` (EN/VI) informing learners when the free-tier server is waking up.
- **Free Chrome Extension MV3 (`apps/extension/`)** — Built Manifest V3 companion extension with Shadow DOM floating Quick-Save widget (auto context sentence, Free Dictionary IPA/POS/definition, automatic EN→VI translation via MyMemory), passage AI Smart Extract with multi-provider BYOK key, Popup with Quick Add + Mini Flashcard SRS review + instant Due badge sync + offline Render cold-start queue, and automated `.zip` packaging (`scripts/package-extension.mjs`) served at `/downloads/lexinote-extension.zip`.
- **Non-Intrusive Extension Onboarding & 1-Click Sync (`apps/frontend/`)** — Added Chromium-desktop-only dismissible Dashboard nudge banner (shown after user adds their first word), contextual tip in `AiExtractModal`, permanent Settings Extension section, `ExtensionGuideModal` with 4-step `chrome://extensions` guide + 1-click Copy & Download, zero-FOB `web-bridge.js` detection, and 1-click Account + BYOK AI Key sync.
- **Chrome Extension CORS Policy (`apps/backend/`)** — Added `apps/backend/src/common/utils/cors.util.ts` supporting `chrome-extension://<32-char a-p id>` origins controlled via `ALLOW_CHROME_EXTENSIONS` and `ALLOWED_EXTENSION_IDS`, covered by unit and Fastify E2E tests.
- **Root Monorepo Orchestrator (`package.json`)** — Added root scripts (`lint:all`, `test:all`, `build:all`, `build:extension`, `check:prod`).

### 🔧 Changed
- **Monorepo Restructure (`apps/`)** — Reorganized `backend/`, `frontend/`, `dashboard/` into `apps/backend/`, `apps/frontend/`, `apps/dashboard/` alongside `apps/extension/`, updated `.github/dependabot.yml`, and synced all documentation across `README.md` and `docs/`.
- **CI Workflow & Production Root Directories (`.github/workflows/ci.yml`, Vercel, Render)** — Updated Vercel (`apps/frontend`, `apps/dashboard`) and Render (`apps/backend/`) Root Directories and expanded GitHub Actions CI to 4 parallel Node 22.x jobs (`Backend`, `Client Web`, `Admin Dashboard`, `Chrome Extension` + `.zip` verification).
- **Dependency Maintenance (`apps/backend/`, `apps/frontend/`, `apps/dashboard/`, `apps/extension/`)** — Consolidated 18 Dependabot updates across all 4 apps:
  - Minor/patch: `prettier` `^3.10.3`, `vite` `^8.4.5`, `react-router-dom` `^7.18.8`, `tailwindcss` & `@tailwindcss/postcss` `^4.3.5`, `tailwind-merge` `^3.7.3`, `@vitejs/plugin-react` `^6.4.0`, `eslint-plugin-react-refresh` `^0.5.8`, `lucide-react` `^1.95.0`.
  - Lockstep & major upgrades: Prisma stack (`prisma`, `@prisma/client`, `@prisma/adapter-pg` `^7.10.1`), `nodemailer` `^11.1.0`, `@nestjs/cli` `^12.1.0` (with `@nestjs/schematics` `^12.0.13`, `ts-loader` `^9.5.4`), `i18next` `^27.2.16` + `react-i18next` `^18.0.4`, `lucide-react` `^1.95.0` & `@types/node` `^26.6.12` in extension, `eslint` `^10.17.0` (with `@eslint/js` `^10.0.1`, `eslint-plugin-react-hooks` `^7.1.1`, `eslint-plugin-react-refresh` `^0.5.8`), and `vitest` `^5.1.2` (with `@testing-library/jest-dom` `^8.0.0` + `/vitest` setup); removed deprecated stub `@types/bcryptjs` (`bcryptjs` 3.x ships built-in types) and cleaned up merged `feat/monorepo-chrome-extension` branch. Held `typescript` at `~5.9.3` (upstream `typescript-eslint` peer constraint `<6.1.0`).
  - Security hardening (`npm audit fix`): patched all Critical and non-breaking High advisories across `apps/backend` (upgraded `@fastify/static` `^10.1.12`, `@nestjs/platform-fastify`, `fastify`, `cross-spawn`, `lodash`, `path-to-regexp`; removed unused `@swc/cli` / `@swc/core`; verified clean `npm 10 ci` & Jest E2E ESM transform) and `apps/frontend` (`11` → `1` remaining npm-unpatched `xlsx`, `0` critical).

### 🐛 Fixed
- **First-Time User UX & Accessibility (`apps/frontend/`)** — Fixed skipped `/welcome` onboarding and duplicate success modals on `/verify-email`, strengthened modal backdrop & opaque card contrast, replaced dead-end empty states on `/study`, `/match-game`, and `/dashboard` with direct Curated Decks/Library CTAs, fixed English Quiz/Listening distractor language leak to Vietnamese meanings, added pre-login `EN | VI` switcher in `Navbar`, fixed singular/plural word counts (`1 word`, `1 word due`), tightened `/register` and `WordForm` spacing with `*` required indicators, and improved future-day streak circle contrast.

---

## 🔐 [Profile Security, Gemini AI Extract & Dashboard Overhaul] — 2026-11-30 to 2026-12-26

### ✨ Added
- **Client Profile Security (`frontend/`, `backend/`)** — Added active device/session management (`GET /auth/sessions`, `DELETE /auth/sessions/:sessionId`, `POST /auth/sessions/revoke-others`, `DELETE /auth/sessions`) and two-step email change with 6-digit OTP verification (`POST /auth/request-email-change`, `POST /auth/confirm-email-change`), including full EN/VI translations and unit tests (`ProfilePage.spec.tsx`, `auth.service.spec.ts`).
- **Gemini AI Vocabulary Extraction (`backend/`)** — Integrated Gemini REST API (`GEMINI_API_KEY`, `GEMINI_MODEL`, default `gemini-2.5-flash`) with 15s timeout and automatic fallback to the local heuristic extractor in `POST /words/ai-extract`.
- **Append-Only Review History & SM-2 Repetitions (`backend/`)** — Added Prisma migration `20261205000000_srs_repetitions_review_log_and_indexes` introducing `ReviewLog` and separate `repetitions` tracking for accurate streaks and SM-2 interval calculation.
- **Dynamic Runtime Security & Logging (`backend/`, `dashboard/`)** — Wired `SystemConfig.rateLimit`, `corsEnabled`, and `debugMode` directly into NestJS runtime throttler, Fastify CORS, and `Logger.overrideLogger(...)` with 10s TTL caching and unit tests.
- **Frontend Test Suite & Modular Stats CSS (`frontend/`)** — Installed and configured Vitest + React Testing Library + jsdom (`11` test files, `21` tests) and split the monolithic 3,275-line `StatsPage.css` into 9 modular stylesheets under `src/views/stats/styles/` with zero duplicate selectors.

### 🔧 Changed
- **Strict TypeScript & Zero Explicit `any` (`backend/`, `dashboard/`)** — Enabled `"strict": true` in `dashboard/tsconfig.app.json`, introduced typed request interfaces (`backend/src/common/types/request.types.ts`), eliminated all explicit `any` usages across `backend/src/`, and enforced `@typescript-eslint/no-explicit-any: "error"` with `lint:check` (0 errors, 0 warnings).
- **Documentation & Lockfile Sync** — Synced `backend/package-lock.json` and `frontend/package-lock.json`, updated the Postman collection to match current Client & Dashboard APIs, and cleared all completed Round-2 backlog docs in `docs/bugs/`.
- **Frontend Dependency & CSS Hygiene (`frontend/`)** — Resolved `typescript` vs `typescript-eslint` peer-dependency conflict for clean `npm install` without `--legacy-peer-deps`, centralized shared form/toggle/animation CSS primitives in `index.css`, updated transparent PNG app logo & favicon, and achieved complete EN/VI locale parity.

### 🐛 Fixed
- **Backend Security, Auth & Data Integrity (`backend/`)** — Hardened auth/query/audit flows, fixed Fastify health E2E test (`test/app.e2e-spec.ts`), added comprehensive `AuthService` and `WordService` unit tests (`19` suites, `54` tests), and cleaned up `dependencies`/`devDependencies`.
- **Dashboard P0–P3 Audit Completion (`dashboard/`)** — Fixed 401 refresh race conditions and `/auth/logout` bypass, blocked admin self-reset-password, preserved sessions on transient 5xx/network errors in `ProtectedRoute`, fixed `['Admin']` RTK Query tag invalidation, added focus trapping & error handling in `ReModal`/`ConfirmModal`, sandboxed `EmailPreviewModal`, aligned CSV export filters across all 5 management pages, and improved A11y across badges, tooltips, toasts, pagination, and mobile navigation.
- **Client Auth Resilience (`frontend/`)** — Hardened `localStorage` access in `authSlice.ts` against restricted/private browser storage contexts and resolved client UX/A11y/stats bugs.

### 🗑️ Removed
- Removed unused `autoEnrich` and `autoBackup` config flags from Backend and Dashboard UI.
- Removed duplicate `POST /reviews/game-session` endpoint (superseded by `POST /games/session`).
- Removed duplicate `yarn.lock` files from `backend/` and `frontend/`, unused `@nestjs/platform-express`, legacy `MetaService`, unused Vite/Tailwind template leftovers, and completed backlog files in `docs/bugs/`.

---

## 🧹 [Docs Hub, Dashboard Overhaul & Client Polish] — 2026-11-28 to 2026-11-29

### ✨ Added
- **Centralized Documentation Hub (`docs/`)** — Reorganized architecture, `frontend/`, `dashboard/`, `backend/`, Postman, and bug backlog docs under `docs/` with unified `P0`–`P3` priority and tag conventions.
- **Client Study, Theme & Audio Features (`frontend/`, `backend/`)** — Added weak-word study mode (`/study?mode=weak`), backend-synced language preference (`PATCH /settings`), TTS voice/rate/pitch controls, Dark Mode toggle, extended profile/word metadata display, and Web Audio API sound effects replacing external CDN audio.
- **Dashboard Auth, Moderation & Lifecycle Features (`dashboard/`, `backend/`)** — Added admin `/auth/refresh`, `/auth/logout`, password reset/change, and active session management endpoints; added Moderation batch-reject & Save & Approve, Profile avatar/password/session management, CSV formula-injection neutralization, `ErrorBoundary`, and `Pagination` page-size selector.

### 🔧 Changed
- **Frontend Performance & i18n Parity (`frontend/`)** — Extracted `DashboardPage` from `App.tsx`, added `React.lazy` route/modal splitting and dynamic `xlsx` import, chunked bulk word import/delete to 100 items, debounced search and monthly goal inputs, and achieved full EN/VI translation parity.
- **Dashboard Overhaul & Consistency (`dashboard/`, `backend/`)** — Switched Moderation to server-side filtering, wired real Overview activity feeds and custom date ranges (removing hardcoded KPIs), expanded User/Deck/Word/Audit/Trash filters & bulk actions, enabled compact table density, and unified 100% English admin copy.
- **Tooling & Dead-Code Cleanup** — Removed legacy Axios/React Query/`AuthContext` leftovers from `dashboard/`, removed unused Vite template assets across `frontend/` and `dashboard/`, compressed dashboard public logos, aligned Dashboard TypeScript to `~5.9.3`, added Vitest specs, and pruned completed E2E bug reports and resolved backlog tasks.

### 🐛 Fixed
- **Client Auth, Study & UI Reliability (`frontend/`)** — Added single-flight refresh token mutex in `apiSlice`, snapshotted `StudyMode` review queue and escaped Writing regex, moved `MatchGame` completion side effects out of state updaters, memoized `DialogContext`, fixed emoji avatar 404s on `LeaderboardSection`, corrected mastery denominator math, and fixed CSS keyframe collisions, WCAG contrast, mobile overflows, and `CuteSelect` checkmark encoding.
- **Dashboard Critical & Logic Bugs (`dashboard/`, `backend/`)** — Added mutex-guarded 401 refresh, safe `localStorage` parsing, `ProtectedRoute` role verification, and self-lockout guards; stripped non-whitelisted `timestamp` from `PATCH /config`, fixed `REQ/MIN` unit and maintenance/cleanup confirmations, removed dangerous word-delete fallback and fake success toasts in Moderation, fixed `ReModal` scrolling/nested stack/ARIA, portal `Tooltip`, double scrollbars, safe archive restoration, actor/IP audit logging, and `getDistinctWordTypes` blank handling.

---

## 🛡️ [Curated Decks, Maintenance Mode & Hardening] — 2026-10-04 to 2026-10-19

### ✨ Added
- **Curated Vocabulary Decks (`frontend/`, `dashboard/`, `backend/`)** — Added `Deck` and `DeckWord` models, client `DecksPage` & `DeckDetailModal` for browsing and importing curated word lists, and `DeckAdminModule` / `DeckManagementPage` for admin deck CRUD.
- **AI Vocabulary Extraction (`frontend/`, `backend/`)** — Added `POST /words/ai-extract` (`AiExtractDto`) and `AiExtractModal` for extracting vocabulary candidates from English text passages.
- **Maintenance Mode, Health & Cleaners (`frontend/`, `dashboard/`, `backend/`)** — Added global `SystemMaintenanceGuard` (with HTTP `503` client maintenance notices), live server health metrics in `OverviewPage`, and `CleanersController` for purging expired tokens and orphaned records.
- **Admin CSV Exports & Analytics Utils (`dashboard/`, `backend/`)** — Added CSV export endpoints/DTOs for Users, Words, Audit Logs, Archives, and Analytics alongside unit-tested lexical clustering and analytics helpers.
- **Validation & Unit Test Expansion** — Introduced strict query/action DTOs across moderation, words, users, decks, audit, and auth; added unit tests for `Button`, `CuteSelect`, `Modal`, `SystemConfigPage`, and `wordTypeUtils`.

### 🔧 Changed
- **Backend Security & Hardening (`backend/`)** — Added public schema access hardening migration, strengthened production CORS and DTO array-size limits, enforced secure password lengths in admin seeding scripts, and cleaned up deprecated dashboard API files.
- **Code Maintainability & Error Handling** — Standardized word-type normalization (`wordTypeUtils`), improved alert types and error feedback across client views, and refactored dashboard/backend modules.

### 🐛 Fixed
- **Dashboard E2E & Responsive Polish (`dashboard/`, `backend/`)** — Fixed ease-factor math display, `EmailPreviewModal` layout alignment, `Ctrl+K` quick-search focus, mobile header wrapping, dark mode overview styling, and unban confirmation modal variant.

---

## 🏆 [Admin Dashboard Launch, Moderation & Gamification] — 2026-09-15 to 2026-09-27

### ✨ Added
- **Admin Dashboard Portal (`dashboard/`, `backend/src/dashboard/`)** — Launched the standalone React 19 + Tailwind CSS 4 + shadcn/Base UI + RTK Query admin application (`OverviewPage`, `UserManagementPage`, `WordLibraryPage`, `ModerationPage`, `AuditLogPage`, `TrashPage`, `SystemConfigPage`, `ProfilePage`, `SettingsPage`) backed by `/api/v1/dashboard` NestJS modules.
- **User Moderation & Rich Vocabulary Attributes** — Added `banReason`, `/ban` & `/unban` APIs, `BanUserModal`, expanded `ModerationStatus` (`APPROVED`, `PENDING`, `REJECTED`, `NEEDS_EDIT`), moderation reject & request-edit flows with audit logs and emails, word ownership transfer modal, and IPA `phonetic` + `audioUrl` fields.
- **Achievements, Weekly Leaderboard & TTS (`frontend/`, `backend/`)** — Added `AchievementModule` & `AchievementsSection` with confetti animations, `GameModule` & weekly leaderboard (Top 3 podium + Top 10 results), and client Web Speech TTS playback.
- **Transactional Email Engine (`backend/src/common/mail/`)** — Built `MailService` and HTML email templates supporting Brevo HTTP API and Nodemailer SMTP fallbacks for email verification, password reset, account ban, and word moderation notices.
- **Postman Collection & API Docs** — Added a full Client + Dashboard Postman collection with automatic token capture, Swagger UI / OpenAPI JSON setup docs, and separate `/api/v1/client` & `/api/v1/dashboard` namespace documentation.

### 🔧 Changed
- **Documentation & Deployment Configs** — Corrected documented backend runtime from Express to Fastify, and added `.env.example` templates and Vercel deployment configurations.

### 🔩 Chore
- **Knowledge Graph & Test Setup** — Integrated Graphify codebase analysis tooling (`backend/graphify-out/`) and added initial frontend/backend test suites.

---

## 📊 [Statistics, Profile & SRS Refinement] — 2026-05-16

### ✨ Added
- **Comprehensive Statistics Dashboard** — A new analytics suite featuring streak tracking, weekly activity charts, learning progress segmentation (Mastered/Learning/New), category-specific insights, and deep-dive detail views for activity and mastery.
- **Enhanced Profile & Security** — Refined Profile page with an emoji-based avatar picker, password change modal with validation, and a secure "Danger Zone" for account deactivation.
- **Reusable UI Components** — Introduced a polished, animated `Modal` component and enhanced `Skeleton` loaders for a smoother UX.
- **Analytics Engine** — Implemented backend logic for real-time calculation of learning accuracy, time spent, and automatic identification of "weak words" for targeted study.

### 🔧 Changed
- **SRS Algorithm Refinement** — Optimized the Sm-2 algorithm logic with better interval scaling and improved BigInt timestamp precision.
- **Dashboard Evolution** — Upgraded the main dashboard with live progress cards and "Recently Added" word previews featuring visual progress bars.

### 🐛 Fixed
- **Data Integrity** — Resolved critical foreign key constraint issues in Word/Review services and improved bulk operation stability.
- **Backend Stability** — Initialized centralized error logging and improved CORS handling for production environments.

---

## ⚡ [Spaced Repetition & Mini-Games] — 2026-04-27


### ✨ Added
- **Match Game** — A new vocabulary matching mini-game with two-column layout, real-time score tracking, error/success animations, and sound effects.
- **SRS Flashcard System** — Implemented a Spaced Repetition System in Study Mode with flip-card animations and a 3-tier rating system (Hard / Medium / Easy) for optimized memory retention.
- **Global Sound Engine** — Centralized `useSound` hook providing audio feedback for clicks, flips, successes, errors, and game wins across the entire application.
- **Danger Zone & Account Management** — Added a dedicated danger zone section in the Profile page, allowing users to deactivate their account with confirmation dialogs and full data cleanup.
- **Backend Settings API** — Extended the Settings service with dedicated endpoints for user preferences management, sound settings persistence, and account deactivation.

### 🔧 Changed
- **Modular CSS Architecture** — Refactored all frontend components and views into isolated CSS modules, eliminating global style collisions and improving maintainability.
- **Settings & Preferences Redesign** — Rebuilt the Settings page into organized sections with a new Language & Study sub-page, toggle switches for sound, and a polished `CuteSelect` dropdown component.
- **Profile Page Enhancement** — Added inline avatar picker with 24 emoji options, editable display name, and a password change modal with visibility toggles.
- **Dependency Modernization** — Upgraded core dependencies via Dependabot:
  - Frontend: TypeScript `5.9.3` → `6.0.2`, React Router → `7.14.0`, i18next `25.10.2` → `26.0.3`, react-i18next → `16.6.5`
  - Backend: Prisma `7.5.0` → `7.8.0`, ESLint `9.39.4` → `10.2.1`, `@nestjs/schematics` bump, `@types/supertest` → `7.2.0`

### 🐛 Fixed
- **Vercel Build Stability** — Resolved critical TypeScript compilation errors: added missing `style` prop to `Card` component interface and removed all unused imports/variables in `SettingsPage`.

---

## ⚡ [Performance & Project Structure] — 2026-04-02 to 2026-04-07

### ✨ Added
- **CI/CD Pipeline** — Configured GitHub Actions workflow for automated testing and deployment.
- **Dependabot Integration** — Set up automated dependency monitoring for frontend, backend, and GitHub Actions.
- **Community & Contribution Docs** — Added `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, issue templates (bug report, feature request), and a PR template.
- **Welcome Guide** — Built a full-screen onboarding experience for new users with illustrated cover images and step-by-step navigation.
- **Global Rate Limiting** — Enabled `ThrottlerGuard` globally to protect the API from DDoS and spam.
- **Fastify Payload Compression** — Integrated `@fastify/compress` for Gzip/Brotli response compression, reducing network latency.
- **SWC Compiler Integration** — Replaced standard `tsc` with `@swc/core` & `@swc/cli` in `nest-cli.json` to deliver ~20× faster compilation.

### 🔧 Changed
- **Backend Restructuring** — Consolidated `backend-nest/` into `backend/`, fully removing the legacy Sails.js codebase and establishing NestJS as the sole backend framework.
- **Database B-Tree Indexing** — Added Prisma schema indexes on `Word.ownerId`, `WordRelation.wordId`, `Review.nextReview`, and `RefreshToken` fields, eliminating sequential scans.
- **Bulk Import Optimization** — Rewrote `WordService.importBulk` with async chunk batching (`Promise.all`), increasing CSV import throughput by >10× and stopping N+1 query bottlenecks.
- **Frontend Perf Strategy** — Reverted SPA speculative prerendering to `prefetch` to avoid background React auth-state collision (401 session resets).
- **RAM Bounds Guarding** — Added a `take: 100` hard limit in `ReviewService.getDueWords` with priority sorting, preventing memory overflow on massive overdue queues.
- **Repository Cleanup** — Updated `.gitignore` to exclude project metadata files and removed assistant meta tags from the remote repository.

### 🐛 Fixed
- **CORS Configuration** — Fixed cross-origin request handling in the NestJS backend for production deployments.

---

## 🏗️ [Backend Migration & Full-Stack App] — 2026-03-29

### ✨ Added
- **NestJS Backend** — Initialized the new NestJS backend with Prisma ORM configuration and database schema.
- **Authentication Service** — Implemented robust JWT-based session management with access/refresh token rotation, email verification, and password reset flows.
- **Database Synchronization** — Added a PowerShell script (`sync-db.ps1`) to synchronize local and remote Supabase databases effortlessly.
- **Frontend App Shell** — Built the main `App` component with React Router, authentication guards, and a complete dashboard layout structure.
- **RTK Query Integration** — Set up an RTK Query API slice with automatic token refresh, 401 interception, and seamless session handling.

---

## 🌐 [Backend Enhancements & i18n Setup] — 2026-03-22

### ✨ Added
- **Language & Settings** — Added word types management in settings (noun, verb, adjective, etc.) with a dedicated `LanguageSettingsPage`.
- **JWT Guards & Strategies** — Implemented robust JWT authentication middleware with `JwtAuthGuard` and `JwtStrategy`.
- **System Internals** — Added `MetaController`/`MetaService` for health checks, `ReviewController` for SRS flashcard reviews, and `WordController` for vocabulary CRUD.
- **Internationalization (i18n)** — Integrated `i18next` with automatic language detection and translations across Profile, Navigation, Dashboard, Library, and Games (English & Vietnamese).

### 🐛 Fixed
- **Render Deployment** — Corrected `dist/main` path for Render, added `db:push` scripts, and moved build-time dependencies to production deps.
- **Code Cleanups** — Removed unused i18n imports to optimize component rendering.

### 🔩 Chore
- Added `tsconfig.build.tsbuildinfo` to enable faster incremental TypeScript compilation.

---

## 🔐 [Authentication & Foundation] — 2026-03-21

### ✨ Added
- **Auth Features** — Enhanced password management with a master verification code system and visibility toggles for all password fields.
- **AuthController** — Built out the full authentication controller handling user registration, login, JWT token refresh, email verification, and profile updates.
- **Core Systems Setup** — Deployed foundational global styling alongside a robust authentication framework with session persistence.

---

## 🌱 [Initial Setup & Pre-migration Backend] — 2026-03-17 to 2026-03-20

### ✨ Added
- **Project Initialization** — Created the LexiNote monorepo with frontend and backend workspaces.
- **Frontend Foundations** — Built the initial React-based interface including word management, study mode with flashcards, a word matching game, library view, routing, scroll-to-top functionality, and global CSS styling.
- **Word Import System** — Added a robust import component supporting CSV/Excel file uploads and manual text pasting with instant data preview and validation.
- **Legacy Backend (Sails.js)** — Configured security headers, CORS policies, rate limiting for auth endpoints, PostgreSQL database connections, and Vercel routing rewrites. *(Note: Backend was subsequently migrated to NestJS starting March 22.)*
