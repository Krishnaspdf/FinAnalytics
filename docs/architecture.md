# Architecture

## Status

The current stack is **Next.js** on the frontend and a **Go** HTTP API backed by **MongoDB** on the backend. This is a change from the earlier Python/FastAPI + PostgreSQL + Firebase Authentication foundation; those services are gone from the repository. See [ADR 0001](decisions/0001-go-mongo-stack.md).

Only the account layer (signup, login, logout, current user) is implemented in the Go API. The earlier ledger, imports, trends, categorisation and activity-review endpoints were Python code and have not yet been reimplemented in Go. The `/app` dashboard route currently renders a placeholder.

## Components

| Component | Current responsibility | Technology |
| --- | --- | --- |
| Frontend | Scroll-driven landing, auth modal, placeholder dashboard, Next proxy for API calls | Next.js (App Router, Turbopack), TypeScript, Tailwind v4, framer-motion, Lenis |
| Backend API | Signup, login, logout, current user | Go, `net/http`, official MongoDB driver (`go.mongodb.org/mongo-driver/v2`) |
| Session store | None server-side; sessions are signed, stateless cookies | JWT (HS256) in an `fa_session` httpOnly cookie |
| Password hashing | Argon2id with a fresh random salt per password, plus a server-side pepper | `golang.org/x/crypto/argon2` |
| Primary database | `finanalytics` database on MongoDB Atlas; `users` collection with a unique index on `email` | MongoDB |
| Redis | Reserved for future import previews and rate limiting | redis:7 in Docker Compose |

## Planned, not implemented

| Component | Planned use | Technology / status |
| --- | --- | --- |
| Ledger, imports, trends, categorisation, activity review | Rebuild the prior behaviour on Go + MongoDB | To be written |
| Payments | Pro subscription checkout and webhooks | **PostgreSQL** is reserved specifically for payments; Razorpay provider likely |
| AI features | Categorisation hints, assistant, forecasts | Design-stage |
| GPU experiments | Batch feature extraction | Design-stage, optional |

## Auth flow

1. The browser calls same-origin paths under `/api/v1/auth/*` on `localhost:3000`.
2. `frontend/next.config.ts` rewrites `/api/v1/*` to `API_INTERNAL_URL` (defaults to `http://127.0.0.1:8000`), which points at the Go API.
3. The Go API returns an `fa_session` cookie: httpOnly, SameSite=Lax, 7-day expiry, `Secure` when `COOKIE_SECURE=true`.
4. Later requests re-enter the proxy with the cookie, so Mongo is never reached from the browser.

Because the proxy keeps the cookie first-party, there is no CORS exchange in the browser.

## Password and session security

- **Hashing:** Argon2id with OWASP-baseline parameters (`memory=64 MiB, time=3, threads=2`), one 16-byte random salt per password, result stored as a PHC string. Parameters can be raised later; the API re-hashes on the next successful login when the stored hash is weaker than the current settings.
- **Pepper:** a server secret from `.env` (`PASSWORD_PEPPER`, HMAC-SHA256 key) is mixed into every password before Argon2id. Rotating it invalidates every stored password, so it must not be changed once real users exist.
- **Dummy verify:** if the email isn't in the database, the API still runs an Argon2 verify against a fixed dummy hash before replying. This keeps the response time constant between known and unknown accounts.
- **Rate limit:** in-process limiter blocks logins for an email after 8 failures within 15 minutes. It is `ponytail:` marked for a Redis-backed replacement once the API runs as more than one instance.
- **Session token:** JWT (HS256), signed with `JWT_SECRET`, carries `sub`, `iat`, `exp`. No server-side revocation list; rotating `JWT_SECRET` signs everyone out.

## India-first money representation

INR is the initial currency. Amounts must be stored exactly (planned representation: integer paise in Mongo documents, with the currency code kept explicit on each record). The ledger rebuild inherits this rule.

## Trust and integration boundaries

- Every request that reads or writes a user's records must verify the session cookie and scope its query by that user id.
- There are no direct bank connections; data arrives through manual entry or statement imports.
- Statement imports are sensitive user data. When the import service is rebuilt, process only what's needed, show a preview before saving, and discard the uploaded file after parsing.
- Razorpay (planned) will handle Pro checkout and will live against PostgreSQL. Payment signatures must be verified and webhooks must be idempotent.

## Deployment and operations

- **Local:** `go run ./backend` for the API, `pnpm dev` for the frontend, Mongo Atlas for the database.
- **Compose:** `docker compose up --build` brings up Redis, the Go API (distroless image) and the Next dev server. Mongo stays remote.
- Hosting, monitoring, backup/recovery, incident runbooks: TBD.

## Design questions

- When Pro payments arrive, how do PostgreSQL (payments) and MongoDB (user data) reconcile in a checkout flow?
- What is the retention policy for imported statements once imports return?
- How are session tokens revoked for a specific user without rotating the server secret?
- How are Argon2 parameters re-evaluated as hardware improves?
