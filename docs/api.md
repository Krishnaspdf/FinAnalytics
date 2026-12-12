# API conventions

## Current status

The product brief specifies a Python/FastAPI backend and protected APIs, but does not define endpoint paths, schemas, API versioning, or response formats. No API implementation or OpenAPI specification is present yet. This page captures requirements to follow and decisions to settle during implementation.

## Planned API responsibilities

- Serve user-scoped profiles, financial accounts, transactions, categories, budgets, analytics, forecasts, and anomaly insights.
- Support manual transaction entry and CSV import workflows.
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
- Transaction amount/currency representation, precision, and supported currency set.
- Import preview, validation error, partial success, duplicate detection, and retry behavior.
- Anomaly/forecast response semantics and model confidence/explanation fields.
- Webhook endpoints, signature validation, replay protection, and retry strategy.

## Financial operation rules

FinAnalytics is not a money-transfer service. For records and subscription operations, clearly define state transitions, duplicate-request behavior, currency/amount precision, audit events, and reconciliation rules. Never imply that an anomaly prediction is a confirmed fraud event or that an insight is professional financial advice.

## Examples

When API examples are added, use fictional users, identifiers, and amounts. Do not include credentials, live payment tokens, or customer records.
