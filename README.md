<p align="center">
      <img
        src="./frontend/public/icon.png"
        width="200"
        height="200"
      />
    </p>

# <p align="center">FinAnalytics</p>


## Preview

<p align="center">
    <img src="./frontend//public/pages/landing.png" width="900" height="400" />
</p>

### Intelligent Personal Finance & Transaction Intelligence Platform

India-first personal finance analytics, starting with manual transaction entry and an INR dashboard.

## Current foundation

- Next.js frontend with a scroll-driven landing page and an email/password sign-in modal.
- Go API (`backend/`) on the standard library router, with MongoDB (`finanalytics` database, `users` collection).
- Passwords hashed with Argon2id (random salt per password) plus a server-side pepper; sessions are signed JWTs in an httpOnly cookie.
- The Next dev server proxies `/api/v1/*` to the API, so the session cookie stays first-party.

The ledger, statement-import and insight features were Python/Postgres and are being rebuilt on Go + MongoDB. Postgres will come back only for payments. See [MVP plan](docs/mvp-plan.md).

## Local setup

### Prerequisites

- Go 1.26 or newer
- Node.js 20.9 or newer and pnpm
- A MongoDB connection string

### 1. Configure the environment

From the repository root:

```bash
cp .env.example .env
```

Set `MONGODB_URI`, then generate the two secrets:

```bash
openssl rand -base64 48   # JWT_SECRET
openssl rand -base64 48   # PASSWORD_PEPPER
```

Never rotate `PASSWORD_PEPPER` once real users exist: every stored password depends on it.

### 2. Start the API

```bash
cd backend
go run .
```

It listens on `http://localhost:8000` (`GET /health`). Auth routes: `POST /api/v1/auth/signup`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`. Run `go test ./...` for the hashing and session tests.

### 3. Start the frontend

In a second terminal:

```bash
cd frontend
pnpm install
pnpm dev
```

Open `http://localhost:3000` and use **Get started** to create an account. `/login` opens the same modal directly.

Or run everything with `docker compose up --build`.

## Documentation

- [MVP plan](docs/mvp-plan.md)
- [Architecture](docs/architecture.md)
- [Development guide](docs/development.md)
- [Security and data handling](docs/security-and-data.md)
- [API conventions](docs/api.md)
- [Design direction](DESIGN.md)
