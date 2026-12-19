# Development guide

## Prerequisites

- Go 1.26 or newer
- Node.js 20.9 or newer and pnpm
- A MongoDB connection string (Atlas or local)
- Docker Desktop, only if you want to run with Compose

## Local setup

1. Copy the root `.env.example` to `.env` and fill in `MONGODB_URI`. The repo already has a test Atlas URI in `.env` for development; rotate the password before using it for anything real.
2. Generate the two secrets and put them in `.env`:

   ```bash
   openssl rand -base64 48   # JWT_SECRET
   openssl rand -base64 48   # PASSWORD_PEPPER
   ```

   `PASSWORD_PEPPER` must never change once real users exist — every stored password depends on it.
3. Start the API:

   ```bash
   cd backend
   go run .
   ```

   It listens on `http://localhost:8000` (`GET /health`). Run `go test ./...` for the hashing, session, and email-validation tests.
4. In another terminal, start the frontend:

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

5. Visit `http://localhost:3000`. The nav's **Get started** opens the auth modal; `/login` and `/login?mode=signup` deep-link into it. `/app` currently renders a placeholder.

The frontend never calls the Go API directly from the browser. `frontend/next.config.ts` proxies `/api/v1/*` to `API_INTERNAL_URL` (default `http://127.0.0.1:8000`), so the `fa_session` cookie stays first-party and no CORS exchange happens in the browser.

## Running with Docker

```bash
docker compose up --build
```

Compose starts Redis, the Go API (distroless image) and the Next dev server. Mongo stays remote (the URI in `.env` is read by the API container).

## Current implementation

- `backend/` is a Go HTTP API on `net/http` using the official MongoDB driver. It exposes `/health` and the auth routes. Passwords are hashed with Argon2id (per-password random salt) and peppered with a server secret; sessions are JWTs in httpOnly cookies.
- `frontend/` is a Next.js App Router app. `/` is a scroll-driven cinematic landing (`src/components/landing/`); the auth modal (`src/components/auth/`) handles signup and sign-in. `/app` is a placeholder until the dashboard is rebuilt.
- `docker-compose.yml` runs Redis, the Go API, and the Next dev server. Postgres is reserved for payments and is not in Compose yet.

The earlier ledger, imports, trends, categorisation and activity-review endpoints were Python code and have been removed. They need rebuilding in Go. See [ADR 0001](decisions/0001-go-mongo-stack.md).

## Environment and secrets

Never commit `.env` or `frontend/.env.local`. The repo's `.gitignore` already excludes them. If you rotate the Mongo password, update `.env` immediately — anyone running the API against a dead URI will see a startup error, which is intentional.

## Common commands

| Task | Command |
| --- | --- |
| Start Redis (optional) | `docker compose up -d redis` |
| Run API | `cd backend && go run .` |
| Run API tests | `cd backend && go test ./...` |
| Vet Go code | `cd backend && go vet ./...` |
| Build API binary | `cd backend && go build -o /tmp/fa-api .` |
| Start frontend | `cd frontend && pnpm dev` |
| Typecheck frontend | `cd frontend && pnpm exec tsc --noEmit` |
| Build frontend | `cd frontend && pnpm build` |
| Everything in one shot | `docker compose up --build` |

Branch policy and CI are TBD.
