# FinAnalytics

### Intelligent Personal Finance & Transaction Intelligence Platform

India-first personal finance analytics, starting with manual transaction entry and an INR dashboard.

## Current foundation

- Next.js frontend with Firebase email/password and Google sign-in.
- FastAPI API that verifies Firebase ID tokens.
- PostgreSQL transaction ledger with amounts stored as integer paise.
- Monthly INR inflow, outflow, net cash flow, spending categories, and transaction list.
- PDF, CSV, and Excel statement imports with column mapping, preview, confirmation, and duplicate skipping.
- Docker Compose services for PostgreSQL and Redis.
- Dark interface following the [FinAnalytics design direction](DESIGN.md).

The current slice supports manual entry and statement imports. Scanned PDF OCR, anomaly prompts, subscriptions, and AI features remain planned. See [MVP plan](docs/mvp-plan.md).

## Local setup

### Prerequisites

- Node.js 20.9 or newer and pnpm
- Python 3.12
- Docker Desktop
- A Firebase project with Email/Password and Google sign-in enabled
- A Firebase Admin service account for local API token verification

### 1. Configure local environment

From the repository root:

```bash
cp .env.example .env
```

If you change `POSTGRES_PASSWORD`, update the password in `DATABASE_URL` to the same value. Keep this local-only. Set `FIREBASE_SERVICE_ACCOUNT_PATH` to the absolute path of your Firebase Admin service-account JSON file. Do not put that file in this repository.

Create `frontend/.env.local` with the frontend values from `.env.example`:

```bash
cat > frontend/.env.local <<'FRONTEND_ENV'
NEXT_PUBLIC_API_BASE_URL=
NEXT_PUBLIC_FIREBASE_API_KEY=your-web-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-firebase-project-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-web-app-id
FRONTEND_ENV
```

The web config is available in Firebase Console → Project settings → Your apps. Enable Email/Password and Google under Authentication → Sign-in method.

### 2. Start local services

```bash
docker compose up -d
```

### 3. Start the API

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

The API health endpoint is `http://localhost:8000/health`; interactive API docs are at `http://localhost:8000/docs`.

### 4. Start the frontend

In a second terminal, from the repository root:

```bash
cd frontend
pnpm install
pnpm dev
```

Open `http://localhost:3000`, create an account or sign in, then add an inflow or outflow transaction. The dashboard shows the selected month's totals and spending breakdown.

## Documentation

- [MVP plan](docs/mvp-plan.md)
- [Architecture](docs/architecture.md)
- [Development guide](docs/development.md)
- [Security and data handling](docs/security-and-data.md)
- [API conventions](docs/api.md)
- [Design direction](DESIGN.md)
