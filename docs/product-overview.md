# Product overview

## Summary

- **Name:** FinAnalytics
- **Description:** Intelligent personal finance and transaction intelligence platform
- **Stage:** Account layer live on Go + MongoDB; the landing page is a scroll-driven cinematic. Manual entry, dashboard, trends, activity review and statement imports are being rebuilt after a stack change — see [ADR 0001](decisions/0001-go-mongo-stack.md)
- **Product owner:** Krishnaspdf
- **Initial market:** India
- **Initial currency:** INR
- **Expansion:** International markets and additional currencies after the India-first release
- **Initial pilot audience:** Friends and family; financing professionals and galla owners are candidate user groups to validate

FinAnalytics helps users understand their financial activity by analyzing transactions they enter or import. It combines personal finance dashboards, unusual-activity prompts, forecasts, and a conversational assistant. The engineering project also evaluates GPU acceleration for data processing.

## Intended users and problem

FinAnalytics is for people who want to review and understand their income, spending, budgets, and financial trends. The first market is India. Friends and family are the initial pilot audience; financing professionals and galla owners are candidate segments to validate through user research. The product aims to turn raw transaction history into clear, explainable summaries and review prompts.

## Product boundaries

- India and INR are the initial market and currency; international expansion is planned later.
- Initial transaction data comes from manual entry and PDF, CSV, or Excel imports. Direct bank integrations are out of scope for the initial release.
- No money transfers, banking services, or payment processing on behalf of users.
- Razorpay is planned only for checkout and billing of FinAnalytics Pro.
- Insights and unusual-activity alerts are informational, not professional financial advice or definitive fraud determinations.

## Planned capabilities

1. **Identity and profiles:** email/password sign-in with Argon2id-hashed passwords and signed session cookies; protected APIs; personal finance profiles. Google / Apple sign-in are not in the initial release.
2. **Financial dashboard:** INR income and expenditure, monthly cash flow, category spending, transaction history, and visualizations.
3. **Transaction management:** manual entry; PDF, CSV, and Excel imports; automatic categorization; duplicate detection; search, filters, and sorting.
4. **Financial intelligence:** large-amount and repetitive-activity review prompts, explainable alerts, spending analysis, personalized insights, and monthly forecasts.
5. **Financial assistant:** natural-language queries, summaries, budget and trend explanations, and tool-based retrieval restricted to the user's own financial data.
6. **Pro billing:** Razorpay checkout using supported payment methods, payment verification, webhook processing, subscription management, and payment history.
7. **GPU experimentation:** CUDA C++ kernels, RAPIDS cuDF processing, parallel feature extraction, and CPU/GPU benchmarks across dataset sizes.

## Free and Pro proposal

Keep transaction ownership and core visibility free. Users should not have to pay to inspect or correct their own imported data.

| Free | Pro |
| --- | --- |
| Manual transaction entry and PDF, CSV, and Excel imports | Personalized monthly cash-flow forecasts |
| Edit or delete individual manual and imported transactions; transaction search, filters, categorization, and duplicate review | Bulk transaction deletion and advanced period comparisons with personalized trend analysis |
| Core income, spending, and category dashboard | Conversational financial assistant with user-scoped data retrieval |
| Explainable rule-based unusual-activity prompts and trusted-party controls | Advanced anomaly patterns and configurable alerting |
| Monthly summary | Budgets, goal tracking, and richer reports |

Keep file formats, individual transaction corrections, and deletion of individual records out of the paywall. Bulk deletion is a Pro feature. Pro price, free-trial policy, and any fair-use limits are TBD and should be set after estimating Indian user willingness to pay and processing costs. Launch subscriptions through Razorpay after the core product is usable.

## Unusual-activity behavior

Alerts are requests for review, never fraud verdicts. For the first release:

- Compare a transaction with the user's own recent history, preferably transactions with the same merchant/category and direction (money in or out).
- Flag a large transaction only when it is a clear outlier against that personal baseline; a large inflow or outflow by itself is not enough.
- Flag rapid repetition when near-identical transactions occur unusually often or cluster in a short period. Expected subscriptions or regular payments should not be repeatedly flagged.
- Let users mark a payee or transaction as trusted/expected, including family transfers, and dismiss or correct an alert.
- Explain the trigger in plain language, such as “higher than your usual grocery payment” or “similar payment repeated several times today.”
- New accounts without enough history should show limited confidence and avoid pretending that a baseline exists.

Exact thresholds should be tuned against synthetic and pilot data before broad release.

## Planned AI finance agent

Plan an AI agent in the web app as a later feature; the current unusual-activity review is deterministic and does not call an AI model. The agent should summarize a user's financial activity, explain unusual-transaction signals, and help identify trusted payees or recurring payments. Any suspicious outcome must be presented as an uncertain review prompt with its supporting evidence, never as a fraud determination or an instruction to block a transaction. The agent must use only the authenticated user's records, respect trusted-payee and recurring-payment preferences, and allow users to correct or dismiss its suggestions. Keep the rule-based review available as a transparent fallback. Define privacy, retention, evaluation, and human-review requirements before connecting an AI provider.

## Roadmap

- [ ] Full-stack foundation and India/INR transaction model
- [ ] Authentication and user-scoped access
- [ ] Manual entry and PDF, CSV, and Excel imports
- [ ] Dashboard and rule-based unusual-activity prompts
- [ ] Razorpay Pro subscription management
- [ ] Forecasting, advanced analytics, and assistant
- [ ] CUDA/RAPIDS integration and CPU/GPU benchmarks
- [ ] Internationalization and additional currencies

## Success measures

For the India pilot, track import completion and correction rates by file type, duplicate detection quality, time to first useful dashboard, alert dismissal/confirmation rates, returning usage, and user feedback. For Pro, track conversion and retention. For GPU experiments, compare CPU/GPU throughput and latency by dataset size. Set numerical targets after a pilot baseline exists.

## Decisions to make before launch

- Market-specific privacy, security, tax, and consumer-protection review.
- Supported bank statement layouts and the reliability bar for scanned PDF/OCR imports.
- Pro pricing, fair-use limits, and subscription cancellation/refund behavior.
- Retention and deletion periods for imported files and transaction records.
- Final user segments and localization needs for the India pilot.
