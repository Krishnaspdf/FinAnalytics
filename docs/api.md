# API conventions

## Current status

The Go API currently exposes the account layer under `/api/v1/auth`. The earlier Python endpoints for transactions, summaries, trends, imports, categorisation and activity review are gone; they need rebuilding in Go. The sections below record what's live and what's still planned.

## Base shape

- Base path: `/api/v1`.
- Transport: JSON over HTTP; `Content-Type: application/json` on request and response bodies; `Cache-Control: no-store` on all auth responses.
- Auth: session cookie (`fa_session`, httpOnly, SameSite=Lax, 7-day expiry, `Secure` when `COOKIE_SECURE=true`). Set by the API on signup and login, cleared on logout. There is no bearer token.
- Error envelope: `{ "error": string, "field"?: string, "code"?: string }`. Status codes use HTTP defaults (`400` bad JSON, `401` not signed in, `409` conflict, `422` validation, `429` rate limited, `500` unexpected).
- Request body cap: 16 KiB on auth routes.

## Auth routes (live)

| Method | Path | Behaviour |
| --- | --- | --- |
| `POST` | `/api/v1/auth/signup` | Creates a user. Body: `{ name, email, password }`. Returns `201` with the user and sets `fa_session`. `409 email_taken` if the email is already registered. |
| `POST` | `/api/v1/auth/login` | Verifies credentials, returns `200` with the user and sets `fa_session`. `401 bad_credentials` for a wrong password **or** an unknown email (identical response, identical timing). `429 rate_limited` after 8 failures within 15 minutes for that email. |
| `POST` | `/api/v1/auth/logout` | Clears `fa_session`. Returns `204`. |
| `GET` | `/api/v1/auth/me` | Returns the current user. `401 unauthenticated` if no valid cookie. |

The `User` object: `{ id: string, name: string, email: string, created_at: ISO-8601 timestamp }`. The password hash is never returned. Emails are normalised (lowercase, trimmed) on write and on read.

### Validation rules

- `name` is 1-80 characters after collapsing whitespace.
- `email` must contain `@`, must look like `local@domain.tld`, max 254 chars.
- `password` is 8-128 characters on signup; 1-128 on login.

### Rate limiting

In-process and keyed by email: 8 login failures in a 15-minute rolling window triggers `429` for that email. The limiter is `ponytail:` marked for a Redis-backed replacement when the API runs as more than one instance.

## Planned routes

These routes existed in the Python code and will be rebuilt in Go. Shapes may change during the rebuild.

- Transactions: `GET /transactions`, `POST /transactions`, `PUT /transactions/{id}`, `DELETE /transactions/{id}`, and a `GET /ledger` with search, filter, sort and pagination.
- Monthly summary: `GET /summary?month=YYYY-MM`.
- Trends: `GET /trends?month=YYYY-MM&months=3|6|12`.
- Imports: `POST /imports/preview` → `POST /imports/preview/{id}/categories` → `POST /imports/preview/{id}/confirm`. Previews live for 30 minutes in Redis, keyed per-user; uploaded files are read in memory and discarded.
- Categorisation: `GET /categorization/review`, `POST /categorization/assign`, `GET /categorization/rules`, `DELETE /categorization/rules/{id}`.
- Activity review: `GET /activity-review?month=YYYY-MM`, `POST /activity-review/{id}/feedback`.
- Payments: Razorpay checkout initiation, signature verification, webhooks. These belong to PostgreSQL, not MongoDB.

## Conventions to keep

- Every data-owning route must scope its query by the session's `user_id` at the handler level, not just in the frontend.
- INR amounts are stored as integer paise; every API schema includes the currency code explicitly.
- Validation failures use `422` with `{ error, field, code: "invalid" }`. Resource conflicts use `409` with a stable code (`email_taken`, etc.).
- Imports must preview before persisting. A failed or cancelled import must not leave partial records.
- No webhook or external callback handler may be non-idempotent. Razorpay webhooks are the first place this will matter.
- Never log passwords, session tokens, or full payment credentials.

## Examples

Use synthetic users, identifiers and amounts in examples. The Atlas URI currently in `.env` is a test cluster; do not use it in documentation examples.
