# 0001. Switch backend to Go + MongoDB; retire Firebase; reserve Postgres for payments

- **Status:** Accepted
- **Date:** 2026-12-20
- **Owners:** Rishab (rishabnotfound)

## Context

The earlier backend was Python/FastAPI with PostgreSQL (SQLAlchemy + Alembic), Redis, and Firebase Authentication. Development was slow for a small team, the FastAPI + SQLAlchemy + Firebase token-verification chain added moving pieces per request, and Firebase required a service-account file on every developer's machine.

At the time of the switch, the Python backend had reached:

- Firebase email/password + Google sign-in with server-side token verification.
- A ledger, monthly summaries, trend queries, smart categorisation, and activity review.
- PDF, CSV and Excel statement imports with a Redis-backed preview.

All of it was committed (last commit before this change: `69aa4ac`), so it remains recoverable from git history.

## Decision

- Backend is now Go (`backend/`), running on the standard-library `net/http` router with the official MongoDB driver (`go.mongodb.org/mongo-driver/v2`).
- Primary database is MongoDB (`finanalytics` database, `users` collection) on Atlas for dev; connection string lives in the root `.env` as `MONGODB_URI`.
- Authentication is email/password only. Passwords are hashed with Argon2id (per-password random salt) and peppered with a server secret (`PASSWORD_PEPPER`). Sessions are signed JWTs (HS256) delivered in an httpOnly, SameSite=Lax cookie (`fa_session`).
- The Next frontend proxies `/api/v1/*` to the Go API through `API_INTERNAL_URL`, so the session cookie is first-party and there is no CORS exchange.
- Firebase is removed from the codebase (both frontend and backend) and the Firebase service account mount is dropped from `docker-compose.yml`.
- PostgreSQL is reserved for payments and is not in Compose today.
- Google / Apple sign-in are not planned for the initial release.
- The ledger, imports, trends, categorisation, and activity-review endpoints need to be rebuilt in Go; see `docs/api.md` for the shape they should match.
- `/app` currently renders a placeholder until the dashboard is rebuilt.

## Consequences

**What improves**

- One compiled binary (distroless Docker image) instead of a Python runtime + system deps.
- No Firebase service-account file on dev machines, no network round-trip per request to verify a token.
- MongoDB fits the current data shapes; most user and ledger records are documents with a clear owner.
- Password handling is explicit and auditable (Argon2id + pepper + timing equaliser + rate limit) rather than outsourced.

**Tradeoffs**

- Every feature that existed in Python needs to be ported to Go.
- No SSO buttons until Google / Apple sign-in are added.
- No server-side session revocation yet; rotating `JWT_SECRET` is the only way to sign everyone out until a per-user `token_version` or a sessions collection is added.
- The login failure limiter is in-process memory. Running the API as more than one instance requires a Redis-backed limiter.

**Follow-up**

- Rebuild the ledger, imports, trends, categorisation, and activity-review endpoints in Go.
- Replace the placeholder `/app` with the real dashboard.
- Add an account-deletion flow before external launch.
- Decide how MongoDB (user data) and PostgreSQL (payments) reconcile at Razorpay checkout time.
- Add session-revocation support before launch.

## Alternatives considered

- **Keep Python/FastAPI + Postgres + Firebase.** Rejected: too many moving parts for the team size, slower iteration, Firebase onboarding friction.
- **Go + PostgreSQL** (skip Mongo entirely). Deferred: PostgreSQL is reserved for payments where ACID transactions and strong schemas matter. User and ledger data are document-shaped and fit Mongo cleanly.
- **Rust.** Considered. Go won on build time, standard library ergonomics for a small HTTP API, and team familiarity.

## References

- `backend/` source
- `docs/architecture.md`
- `docs/api.md`
- `docs/security-and-data.md`
