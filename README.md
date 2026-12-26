<div align="center">

# 📝 LexiNote

**A full-stack vocabulary learning monorepo with spaced repetition, multi-provider BYOK AI extraction (Gemini, OpenAI, Groq, OpenRouter), analytics, an admin dashboard, and a free Chrome Extension.**

[![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)](https://react.dev/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)](https://fastify.dev/)
[![Prisma](https://img.shields.io/badge/Prisma-7-3982CE?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[Report a bug](https://github.com/MinhTuongLe/LexiNote/issues) · [Request a feature](https://github.com/MinhTuongLe/LexiNote/issues) · [API collection](docs/postman/LexiNote.postman_collection.json)

</div>

## Overview

LexiNote helps learners build and retain English vocabulary through personal word libraries, SM-2 spaced repetition reviews, study analytics, curated decks, BYOK Gemini AI vocabulary extraction, a matching game, and a free Chrome Extension for capturing words on any webpage. The monorepo also includes a dedicated admin dashboard for user, content, moderation, analytics, runtime configuration, and audit management.

## Repository structure

```text
LexiNote/
├── apps/
│   ├── backend/       NestJS API, Fastify adapter, Prisma, PostgreSQL (npm)
│   ├── frontend/      Client learning web app (React 19 + Vite, npm)
│   ├── dashboard/     Admin portal (React 19 + Vite + Tailwind 4, yarn)
│   └── extension/     Chrome Extension MV3 companion (Vite + React 19, npm)
├── docs/              Monorepo documentation, architecture, deployment, extension & Postman collection
├── scripts/           Production verification & Chrome Extension .zip packager
├── package.json       Root orchestrator scripts (dev, lint, test, build)
├── CHANGELOG.md
└── CONTRIBUTING.md
```

### Applications

| Application | Path | Stack | Default URL | API base path |
| --- | --- | --- | --- | --- |
| Backend | `apps/backend/` | NestJS 11, Fastify 5, Prisma 7 | `http://localhost:1337` | — |
| Client Web | `apps/frontend/` | React 19, Vite 8, Redux Toolkit | `http://localhost:5173` | `/api/v1/client` |
| Admin Dashboard | `apps/dashboard/` | React 19, Vite 8, Tailwind 4, shadcn | `http://localhost:5174` | `/api/v1/dashboard` |
| Chrome Extension | `apps/extension/` | Manifest V3, React 19, Vite 8 | Sideload `apps/extension/dist` | `/api/v1/client` |

## Features

- Personal vocabulary CRUD, Curated Decks, Multi-Provider BYOK AI / heuristic vocabulary extraction (`gemini`, `openai`, `groq`, `openrouter` via `X-AI-Api-Key`), and bulk CSV/Excel import & export.
- Free Chrome Extension (Manifest V3): highlight-to-save with auto-captured context sentence & Free Dictionary lookup, passage AI Extract, mini flashcard popup review, offline cold-start queue, and 1-click sync from LexiNote Web.
- Spaced repetition (SM-2) reviews with append-only `ReviewLog` history and detailed learning statistics.
- Weekly activity, progress analytics, weak-word insights, achievements, and Match Game with weekly leaderboard.
- JWT access/refresh-token rotation, active session/device management, email verification, two-step email change OTP, and password recovery.
- Vietnamese and English interfaces (14 locale namespaces) with Light & Dark themes.
- Admin user/session management, curated deck CRUD, word moderation, audit logs, archive recovery, runtime configuration (`rateLimit`, `corsEnabled`, `debugMode`, maintenance mode), and analytics.

## Requirements

- Node.js 20.19+ or 22.12+ (required by Vite 8).
- npm (for `apps/backend`, `apps/frontend`, `apps/extension`) and Yarn (for `apps/dashboard`).
- Python 3 (used by `scripts/package-extension.mjs` to bundle `lexinote-extension.zip`).
- PostgreSQL.

## Local setup

From the repository root:

```bash
# 1. Backend (http://localhost:1337, Swagger: /api/docs)
cd apps/backend && npm install && cp .env.example .env
npx prisma generate && npm run start:dev

# 2. Client frontend (http://localhost:5173)
cd apps/frontend && npm install && cp .env.example .env
npm run dev

# 3. Admin dashboard (http://localhost:5174)
cd apps/dashboard && yarn install && cp .env.example .env
yarn dev

# 4. Chrome Extension (builds apps/extension/dist + zips into apps/frontend/public/downloads/)
cd apps/extension && npm install
npm run build:extension
```

## Useful root commands

```bash
npm run lint:all         # ESLint across backend, frontend, dashboard, extension
npm run test:all         # Jest (unit + e2e) + Vitest across all 4 apps
npm run build:all        # Build backend, extension (+ .zip), frontend, dashboard
npm run build:extension  # Build MV3 extension & package lexinote-extension.zip
npm run check:prod       # Verify Vercel, Render, and Supabase production health
```

## Documentation

- [AI Agent Quick Guide (`docs/agent-guide.md`)](docs/agent-guide.md)
- [Documentation Hub (`docs/README.md`)](docs/README.md)
- [Chrome Extension Guide (`docs/extension/README.md`)](docs/extension/README.md)
- [Architecture Overview (`docs/architecture/overview.md`)](docs/architecture/overview.md) & [Diagrams (`docs/architecture/diagrams.md`)](docs/architecture/diagrams.md)
- [Deployment & Environment Guide (`docs/deployment.md`)](docs/deployment.md)
- [Release & Sync Runbook (`docs/release.md`)](docs/release.md)
- [Bug Log & Backlog (`docs/bugs/README.md`)](docs/bugs/README.md)
- [Postman collection guide (`docs/postman/README.md`)](docs/postman/README.md)
- [Contribution guide](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

This repository currently does not include a `LICENSE` file. The backend package is marked `UNLICENSED`; add and document an explicit license before distributing the project under an open-source license.
