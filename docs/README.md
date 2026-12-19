# FinAnalytics documentation

This documentation describes the FinAnalytics product direction and the current application. The initial market is India and currency is INR, with international expansion planned later.

**Where the code is today (Dec 2026):**

- The backend is Go (`backend/`) on `net/http` + the official MongoDB driver. Only the account layer (signup, login, logout, current user) is live; the ledger, imports, trends, categorisation and activity-review endpoints were Python code and have been removed with the stack change. They need rebuilding in Go. See [ADR 0001](decisions/0001-go-mongo-stack.md).
- The frontend is a Next.js App Router app. `/` is a scroll-driven cinematic landing with a liquid-glass auth modal. `/login` and `/login?mode=signup` open the same modal directly. `/app` renders a placeholder.
- `PASSWORD_PEPPER` in `.env` must never change once real users exist; every stored password depends on it.
- PostgreSQL is reserved for payments and is not in use yet.

Guides below either describe live behaviour or the specification the Go rebuild should match — each page labels itself.

| Document | Purpose |
| --- | --- |
| [Product overview](product-overview.md) | Audience, scope, features, and roadmap |
| [MVP plan](mvp-plan.md) | Release scope, free/Pro split, and acceptance criteria |
| [Design direction](../DESIGN.md) | Dashboard visual system **and** the separate landing + auth visual language |
| [Architecture](architecture.md) | Live components, planned components, and auth flow |
| [Development guide](development.md) | Prerequisites and local setup for Go + Node + Mongo |
| [Security and data handling](security-and-data.md) | Live controls and gaps to close before launch |
| [API conventions](api.md) | Auth routes that exist today; planned routes for the rebuild |
| [Statement imports](imports.md) | Spec the Go rebuild of the import flow should match |
| [Decision records](decisions/README.md) | Significant decisions and their rationale |

## Documentation conventions

- When something is only partly built, say what's live and what's planned on the same page.
- Replace `TBD` only when a decision has an owner or source of truth.
- Keep examples synthetic. Never include credentials, payment details, or real customer records.
- Update the relevant pages — and add an ADR when the change is architecturally significant — when product scope, system behavior, data handling, or setup changes.
