# FinAnalytics MVP plan

> **Status (Dec 2026):** the stack moved to Go + MongoDB. Account creation and sign-in are live; the ledger, imports, dashboard and activity-review sections below describe the behaviour to rebuild on the new stack. See [ADR 0001](decisions/0001-go-mongo-stack.md).

## Goal

Deliver an India-first, INR personal finance product that lets a user import or enter transactions, understand monthly cash flow, and review clear prompts about unusually large or repetitive activity. Treat imported data as user-provided records; there are no direct bank integrations or money movement in this MVP.

## Release 1: usable beta

### 1. Account and privacy basics

- Email/password sign-in on the Go API, with passwords hashed using Argon2id + a server-side pepper, sessions signed as JWTs in an httpOnly cookie. Google / Apple sign-in are not planned for this release. See [architecture](architecture.md).
- Enforce user ownership on every transaction, import, insight, and account endpoint.
- Provide account-level controls for deleting an import and its derived transactions; define full account deletion before external launch.

### 2. Transaction ledger and imports

- Manual transaction entry with date, description/payee, amount, direction, category, and optional notes.
- Import text-based PDF statements, CSV files, and Excel workbooks (`.xlsx` and legacy `.xls`). Scanned/image-only PDFs requiring OCR are not supported in this beta.
- Show a preview before saving. Let the user map columns where needed and confirm detected dates, descriptions, debits, credits, and INR amounts.
- Validate row-level errors and show which entries will be skipped. Detect duplicates within a file and against the user's existing records.
- Require user confirmation before saving parsed data. A failed or cancelled import must not leave partial hidden transactions.
- Support text-based PDFs with recognizable transaction headings. For scanned/image-only PDFs or layouts that cannot be read reliably, show a clear message and ask the user to export CSV or Excel.
- Restrict upload size and file types. Minimize source-file retention; document and implement deletion after parsing or a short, explicit recovery window.

### 3. Core dashboard

- Monthly totals for money in, money out, and net cash flow in INR.
- Category spending breakdown and monthly trend.
- Searchable/filterable transaction list with individual edit and delete controls available to Free users; confirm before deletion.
- Clear empty states and import status so first-time users know what to do next.

### 4. Explainable unusual-activity prompts

- Use user-specific recent history, merchant/category, amount, direction, and timing.
- Prompt review for clear amount outliers or clusters of near-identical payments.
- Do not alert solely because a transaction is a large inflow or outflow; show context and ask the user to confirm whether it is expected.
- Let users mark family members, trusted payees, salary, recurring bills, and other expected activity. Allow “expected” and “not useful” feedback on each prompt.
- Show why a prompt appeared. Never label a transaction as fraud or block it.
- Avoid strong conclusions for new users or categories with too little history.

### Planned AI agent (documentation only)

- Add an in-app agent that can summarize the user's activity, explain unusual transaction patterns, surface a cautious suspicious-activity outcome, and recognize user-confirmed trusted payees or recurring payments.
- Keep all agent retrieval scoped to the authenticated user's records and preference data.
- Treat model output as a review suggestion, show evidence and uncertainty, and never label an activity as confirmed fraud or block it.
- Evaluate accuracy, privacy, retention, prompt-injection resistance, and a rule-based fallback before implementation. The current release remains rule-based; no AI provider is integrated yet.

### 5. Free and Pro

**Free beta:** manual entry; PDF, CSV, and Excel imports; individual editing and deletion of manual or imported transactions; transaction history; core cash-flow/category dashboard; monthly summary; basic explainable review prompts; trusted-party controls.

**Pro:** bulk transaction deletion; advanced forecasts; deeper comparisons and trend insights; conversational assistant; budgets/goals; advanced anomaly patterns and configurable alerts; richer reports. Keep file formats, individual transaction corrections, and access to a user's own records free. Launch Pro billing through Razorpay after the free core flow is stable. Pro pricing and fair-use limits remain open pending cost and pilot feedback.

## Release 2: Pro intelligence

- Razorpay checkout and subscription lifecycle, with signature verification, idempotent webhooks, payment history, cancellation, and clear entitlement behavior.
- Forecasts with visible horizon and uncertainty; advanced analytics; tool-based assistant retrieval restricted to the authenticated user's records.
- Evaluate anomaly rules against pilot feedback before replacing them with or augmenting them with ML.

## Release 3: performance and expansion

- Benchmark CPU processing before integrating remote GPU execution; use GPU only for workloads where reproducible tests show a benefit.
- Add additional currencies and internationalization after currency handling, localization, and market-specific product/privacy requirements are designed.

## MVP acceptance criteria

- A user can create an account, enter transactions, and see only their own data.
- A user can import supported text-based PDF, CSV, and Excel statements, inspect the parsed preview, correct the column mapping, and confirm before saving.
- Import errors are actionable; duplicate records are identified; retrying an import does not silently create duplicate transactions.
- The dashboard shows correct INR inflow, outflow, net, and category totals for the selected month.
- An unusual-activity prompt names the observed pattern and provides a way to mark expected activity, including trusted family transactions.
- Large inflows/outflows are not labeled suspicious solely due to size; alerts remain informational.
- Core transaction management, imports, and basic insights are available without Pro.

## Product decisions recorded

- Initial market: India; initial currency: INR.
- Later expansion: international markets and currencies.
- Import formats: PDF, CSV, and Excel.
- Pilot audience: friends and family; financing professionals and galla owners are candidate segments to validate.
- Pro feature split: as listed above; price and fair-use limits remain to be validated.
