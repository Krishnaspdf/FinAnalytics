# Security and data handling

This page records what the API actually does today and what still needs to be defined before launch. It is not a security assessment or a claim of regulatory compliance. India-specific security, privacy and legal requirements must be reviewed before launch. Requirements for later markets must be reviewed before expansion.

## Data scope

The initial market is India and the initial currency is INR. The current application stores only account records (name, email, Argon2id password hash, timestamps). Ledger, import and insight data will return when those endpoints are rebuilt in Go. FinAnalytics does not store bank credentials or raw card details. Razorpay will handle checkout for the Pro plan; the payment data FinAnalytics retains will be defined when that ships.

| Data category | Purpose | Handling | Retention |
| --- | --- | --- | --- |
| Account identity/profile | Sign-in and personalization | `users` collection on MongoDB; email unique-indexed; Argon2id password hash with a per-password salt and a server-side pepper | No deletion flow yet — add before external launch |
| Session cookie | Authenticated requests | Signed JWT (HS256) in an httpOnly, SameSite=Lax cookie, 7-day expiry, `Secure` behind HTTPS | Expires after 7 days; rotating `JWT_SECRET` signs everyone out |
| Financial transactions | User-scoped analytics (future) | Not present today; planned to live in MongoDB as integer-paise documents scoped by user | TBD when the ledger is rebuilt |
| Derived features and insights | Anomalies, trends, assistant (future) | Not present today | TBD |
| Subscription/payment metadata | Pro access (future) | PostgreSQL is reserved for payments; fields TBD | TBD |
| Imported statement files | Extract transaction rows (future) | Previously processed in memory and discarded; previews cached in Redis for 30 min. The rebuild will follow the same rule | Define and enforce deletion window before launch |
| Operational/security logs | Diagnostics, abuse detection | Standard-library structured log lines; avoid sensitive payloads | TBD |

## Live controls

- **Argon2id** hashing with a fresh random salt per password (OWASP-baseline parameters). Hashes are upgraded on the user's next successful login when parameters change.
- **Pepper** from `.env` (`PASSWORD_PEPPER`, HMAC-SHA256 key) mixed into every password before Argon2id. A leaked database alone cannot be cracked.
- **Timing equaliser:** login runs an Argon2 verify against a dummy hash when the email isn't known, so the response time doesn't reveal whether an account exists.
- **Login rate limit:** 8 failures in 15 minutes per email returns `429`. In-process today; `ponytail:` marked for a Redis-backed replacement when the API scales out.
- **Session cookie:** httpOnly, SameSite=Lax, 7-day expiry, `Secure` when `COOKIE_SECURE=true`.
- **First-party cookie:** the Next server proxies `/api/v1/*` to the Go API, so the browser sees the session cookie as same-origin and there is no CORS exchange.
- **Secrets stay in `.env`** at the repo root. `.env` is `.gitignore`'d. Neither `JWT_SECRET` nor `PASSWORD_PEPPER` is printed by the API, and `PASSWORD_PEPPER` must never change once real users exist.
- **No raw card or bank credentials** are accepted or stored.

## Controls to define before launch

- Security, privacy and legal owners; applicable markets and requirements.
- Account deletion and data export flows.
- Email verification or passkey/SSO support if the beta needs either.
- Session revocation for a specific user without rotating `JWT_SECRET` (requires an active-sessions collection or a user `token_version`).
- Server-shared Redis-backed rate limiter and abuse detection once the API runs as more than one instance.
- Upload limits, malware scanning, parser hardening and safe error reporting for the rebuilt import endpoints.
- AI assistant prompt/tool boundaries, authorization checks and sensitive-data handling when that ships.
- Razorpay webhook replay handling, secret rotation, refund/chargeback handling and reconciliation.
- Backup/recovery, incident reporting, vulnerability management and breach communications.
- Hosting-side protections: HTTPS termination, HSTS, CSP, request-ID propagation, log retention.

## Safe examples and diagnostics

Use synthetic identifiers, transactions and amounts in examples. The Atlas URI currently in `.env` is a dev cluster and must not be referenced in public docs. Avoid logging passwords, tokens, authentication factors, full payment credentials, or unnecessary financial details.
