# API conventions

## Current status

The backend currently exposes protected transaction, summary, and statement-import endpoints under `/api/v1`. FastAPI generates the local OpenAPI document at `/docs`. This page records current routes alongside planned API responsibilities and remaining decisions.

## Planned API responsibilities

- Serve user-scoped profiles, financial accounts, transactions, categories, budgets, analytics, forecasts, and anomaly insights.
- Support manual entry and PDF, CSV, and Excel imports through `/api/v1/imports/preview`, then `/api/v1/imports/preview/{id}/confirm` after user review. Previews are user-scoped, stored in Redis for 30 minutes, and contain parsed row data only; the original file is not stored.
- Support individual transaction updates with `PUT /api/v1/transactions/{id}` and deletion with `DELETE /api/v1/transactions/{id}`. Both routes enforce authenticated user ownership; bulk deletion is planned as a Pro feature.
- Provide tool-based retrieval for the conversational assistant, scoped to the authenticated user's data.
- Support Pro subscription checkout initiation, payment verification, subscription status, and payment history.
- Dispatch or report background analytics work where asynchronous processing is needed.

## Requirements from the product brief

- Integrate Firebase Authentication and enforce authorization on the backend.
- Validate inputs and apply API rate limiting.
- Scope all financial data access to the authenticated user.
- Verify Razorpay payment signatures and validate webhooks; make webhook processing idempotent.
- Avoid storing raw card details or bank credentials.

## Decisions needed

- API base path and versioning/deprecation policy.
- Authentication token verification and authorization model.
- Request/response schema and standard error format.
- Pagination, filtering, sorting, upload limits, and rate-limit behavior.
- Request IDs, audit events, and safe logging/redaction policy.
- Idempotency behavior for transaction creation, imports, payment verification, and webhook events.
- INR amount representation and precision (store exact paise; expose currency explicitly); later currency expansion rules.
- CSV/XLS/XLSX/PDF parsing, scanned-PDF OCR, preview, validation errors, partial success, duplicate detection, and import retry behavior.
- Anomaly/forecast response semantics and model confidence/explanation fields.
- Webhook endpoints, signature validation, replay protection, and retry strategy.

## Financial operation rules

The initial market is India and the initial currency is INR. Represent amounts exactly in paise and include currency in API schemas to support later expansion. FinAnalytics is not a money-transfer service. For records and subscription operations, clearly define state transitions, duplicate-request behavior, currency/amount precision, audit events, and reconciliation rules. Never imply that an anomaly prediction is a confirmed fraud event or that an insight is professional financial advice.

## Examples

When API examples are added, use fictional users, identifiers, and amounts. Do not include credentials, live payment tokens, or customer records.
