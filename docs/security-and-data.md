# Security and data handling

This page records the security direction in the FinAnalytics brief and the controls that still need implementation or policy review. It is not a security assessment or a claim of regulatory compliance. Applicable markets and obligations are TBD and must be reviewed with the appropriate security, privacy, and legal owners.

## Data scope

The initial release is planned to use synthetic data, transactions users enter manually, and CSV imports. Direct bank integrations are out of scope for the initial release. FinAnalytics is not intended to store bank credentials or raw card details. Razorpay processes checkout for FinAnalytics's own Pro plan; payment provider boundaries and the exact payment data retained by FinAnalytics must be confirmed.

| Data category | Purpose | Planned handling | Retention |
| --- | --- | --- | --- |
| Account identity/profile | Sign-in and personalization | Firebase Authentication plus user profile data in PostgreSQL (profile fields TBD) | TBD |
| Financial transactions | User-scoped analytics, budgets, and insights | PostgreSQL; manual and CSV-imported data | TBD |
| Derived features and insights | Anomalies, trends, forecasts, assistant responses | Database and/or job results; exact schema TBD | TBD |
| Subscription/payment metadata | Pro access and payment history | Razorpay integration; retain only required metadata (fields TBD) | TBD |
| Operational/security logs | Diagnostics, audit, abuse detection | Logging platform and fields TBD; avoid sensitive payloads | TBD |

## Planned security controls

- Firebase Authentication for identity verification.
- Backend-enforced authorization and user-scoped database access for all financial records and assistant retrieval.
- Razorpay signature verification and webhook validation with idempotent processing.
- Environment-based secret management; no secrets in source control.
- Input validation and API rate limiting.
- Synthetic development data; no raw card details or bank credentials stored by FinAnalytics.

These controls are design goals, not verified implementation status.

## Controls to define before launch

- Security, privacy, and legal owners; applicable markets and requirements.
- Data minimization, encryption standards, retention/deletion, export, and account closure behavior.
- Role/access model, privileged access review, audit events, and log retention.
- CSV upload limits, malware/content handling, validation, and safe error reporting.
- Protection and retention for data sent to remote GPU infrastructure, including provider review and access controls.
- AI assistant prompt/tool boundaries, authorization checks, and handling of sensitive data in prompts and logs.
- Incident reporting and escalation, backup/recovery, vulnerability management, and breach communication procedures.
- Razorpay webhook replay handling, secret rotation, refund/chargeback handling, and reconciliation.

## Safe examples and diagnostics

Use synthetic identifiers, transactions, and amounts in examples. Avoid logging passwords, tokens, authentication factors, full payment credentials, or unnecessary financial details. Define approved redaction and retention rules before enabling production diagnostics.
