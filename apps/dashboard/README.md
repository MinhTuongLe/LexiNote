# LexiNote Admin Dashboard

The dashboard is the admin-facing React 19 + Vite application for managing users, sessions, vocabulary content, moderation, analytics, system configuration, and audit records.

Dashboard endpoints require a JWT issued to a user with `role=ADMIN`.

## Setup

```powershell
yarn install
Copy-Item .env.example .env
yarn dev
```

The default environment variable points to the dashboard API:

```env
VITE_API_URL=http://localhost:1337/api/v1/dashboard
```

Vite normally chooses the next available port when the client frontend is already using `5173`, commonly `http://localhost:5174`.

## Commands

```powershell
yarn dev
yarn lint
yarn test -- --run
yarn build
yarn preview
```

See the [root README](../README.md) for the complete local setup, Swagger links, and Postman collection.
