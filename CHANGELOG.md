# 📝 Changelog

All notable changes to the **LexiNote** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to Semantic Versioning as it matures.

---

## [Unreleased]

### ✨ Added
- **Round-2 Full-Stack Audit Backlogs (`docs/bugs/`)** — Added comprehensive `backend-backlog.md` (security, data integrity, Prisma, API & tooling) alongside updated Round-2 audits for `frontend-backlog.md` and `dashboard-backlog.md`.

---

## 🚀 [Released / Latest] — 2026-11-28 to 2026-11-29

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
