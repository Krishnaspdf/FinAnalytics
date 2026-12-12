# FinAnalytics

### Intelligent Personal Finance & Transaction Intelligence Platform

**Understand your finances. Detect anomalies. Make smarter decisions.**

FinAnalytics helps people understand their financial activity through transaction imports, spending analytics, unusual-activity review prompts, and later AI-powered insights. The project also evaluates GPU acceleration for financial data processing.

> **Project status:** This repository currently contains project documentation only. The architecture and setup describe the planned product, not implemented components.

## Product scope

FinAnalytics is an India-first personal finance analytics product, using INR as its initial currency, with international expansion planned later. Users can enter transactions or import bank statements and records from PDF, CSV, and Excel files. Direct bank integrations are out of scope for the initial release.

FinAnalytics does not move money, provide banking services, or process payments on behalf of users. Razorpay is planned for billing FinAnalytics Pro. Insights and unusual-activity alerts are informational and are not professional financial advice or definitive fraud determinations.

## Planned capabilities

- Google, Apple, and email/password sign-in, with protected sessions and APIs.
- Manual transaction entry and PDF, CSV, and Excel imports, with preview, validation, duplicate detection, and user confirmation.
- Income, expenditure, INR cash flow, category breakdown, and searchable transaction history.
- Explainable unusual-activity prompts for unusually large or repetitive transactions, with controls for trusted family and other expected activity.
- A free core experience plus Pro forecasting, advanced insights, budgets, and conversational AI; see [MVP plan](docs/mvp-plan.md).
- Razorpay Pro subscription checkout, payment verification, webhooks, subscription management, and payment history.
- CUDA C++ and RAPIDS cuDF experiments with reproducible CPU/GPU benchmarks. GPU processing remains optional to the core app.

## Planned technology stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js, TypeScript, Tailwind CSS |
| Backend API | Python, FastAPI |
| Identity | Firebase Authentication |
| Database and ORM | PostgreSQL, SQLAlchemy |
| Cache and background jobs | Redis, Celery |
| Subscription payments | Razorpay |
| Machine learning | scikit-learn, PyTorch |
| GPU processing | CUDA C++, NVIDIA RAPIDS/cuDF |
| Infrastructure and CI | Docker, GitHub Actions |
| Hosting | Cloud infrastructure; provider TBD |

See [documentation index](docs/README.md), [MVP plan](docs/mvp-plan.md), and [design direction](DESIGN.md).

## Planned repository layout

```text
finanalytics/
├── frontend/
├── backend/
├── ai-engine/
├── gpu-engine/
├── infrastructure/
├── docs/
├── .github/
├── .env.example
├── DESIGN.md
└── README.md
```

These application folders are planned and are not present yet.

## Development setup (planned)

Prerequisites: Node.js LTS, Python 3.12, pnpm, Docker Desktop, PostgreSQL, and Redis. Once application manifests exist, the intended local workflow is to configure `.env` from `.env.example`, start local services with `docker compose up -d`, run the frontend with `pnpm dev`, and start FastAPI with Uvicorn after database migrations. See [Development guide](docs/development.md); commands must be aligned with the actual manifests when implementation begins.

## Roadmap

- [ ] Full-stack application foundation and India/INR transaction model
- [ ] Authentication and user-scoped data access
- [ ] Manual entry and PDF, CSV, and Excel import
- [ ] Dashboard and explainable anomaly review prompts
- [ ] Pro subscriptions through Razorpay
- [ ] Forecasting and conversational assistant
- [ ] CUDA/RAPIDS experiments and CPU/GPU benchmarks
- [ ] Internationalization and additional currencies
- [ ] Cloud deployment

## Security and privacy direction

The design calls for Firebase identity verification, backend-enforced authorization, user-scoped data access, Razorpay signature verification, idempotent webhook handling, environment-based secrets, input validation, and rate limiting. FinAnalytics will not store raw card details or bank credentials. Uploaded statements must be previewed before import, and source-file retention must be minimized. See [Security and data handling](docs/security-and-data.md).

## License and ownership

TBD.
