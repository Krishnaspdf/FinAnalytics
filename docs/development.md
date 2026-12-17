# Development guide

## Prerequisites

- Node.js 20.9 or newer and pnpm
- Python 3.12
- Docker Desktop
- A Firebase project with Email/Password and Google sign-in enabled
- A Firebase Admin service account for local API token verification

## Local setup

1. Copy the root `.env.example` to `.env`. If you change `POSTGRES_PASSWORD`, also change the password in `DATABASE_URL` to match. Set `FIREBASE_SERVICE_ACCOUNT_PATH` to an absolute path outside the repository.
2. Create `frontend/.env.local` with the Firebase web app values from `.env.example`. Leave `NEXT_PUBLIC_API_BASE_URL` blank for local development; the Next.js server proxies `/api/v1` requests to `http://127.0.0.1:8000`. Set `API_INTERNAL_URL` in the frontend server environment if the API is hosted elsewhere. Set `NEXT_PUBLIC_API_BASE_URL` only when the browser should call a separately reachable API directly.
3. Start PostgreSQL and Redis with `docker compose up -d`.
4. Start the backend:

   ```bash
   cd backend
   python3.12 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --reload
   ```

5. In another terminal, start the frontend:

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

6. Visit `http://localhost:3000`. The API health endpoint is `http://localhost:8000/health`; OpenAPI docs are at `http://localhost:8000/docs`.

## Current implementation

- `frontend/` contains a Next.js App Router app with Firebase email/password and Google sign-in.
- `backend/` contains a FastAPI API, Firebase token verification, SQLAlchemy model, and Alembic migration.
- `docker-compose.yml` starts PostgreSQL and Redis for local development. Redis holds import previews for up to 30 minutes; source files themselves are not saved.
- Transactions use integer paise in PostgreSQL and INR formatting in the UI.

The current vertical slice supports manual entry, monthly dashboard totals, and PDF/CSV/Excel imports with a review step. Scanned PDFs requiring OCR, bank-specific layouts that do not expose a readable table, budgets, anomaly prompts, subscription billing, and AI remain future work.

## Environment and secrets

Never commit `.env`, `frontend/.env.local`, Firebase service-account JSON, or other credentials. Use synthetic transactions during development. The Firebase service-account file should remain outside the repository.

## Common commands

| Task | Command |
| --- | --- |
| Start database and Redis | `docker compose up -d` |
| Apply backend migrations | `cd backend && alembic upgrade head` |
| Start backend API | `cd backend && uvicorn app.main:app --reload` |
| Start frontend | `cd frontend && pnpm dev` |
| Build frontend | `cd frontend && pnpm build` |

Branch/release policy and CI requirements are TBD.
