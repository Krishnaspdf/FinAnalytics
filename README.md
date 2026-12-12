# FinAnalytics

### Intelligent Personal Finance & Transaction Intelligence Platform

**Understand your finances. Detect anomalies. Make smarter decisions.**

FinAnalytics is an AI-powered personal finance platform for turning a user's own transaction records into spending insights, anomaly alerts, and forecasts. Users can enter transactions manually or import CSV files, explore cash flow and budgets, and ask a conversational assistant questions about their financial activity.

The project also investigates GPU acceleration for financial data processing. GPU workloads run on separate remote NVIDIA infrastructure so the main application can continue to operate when GPU resources are unavailable.

> **Project status:** This repository currently contains project documentation only. The architecture and setup below describe the agreed project direction; they do not imply that application components have been implemented.

## Product scope

FinAnalytics is a personal finance analytics product. It does not move money, provide banking services, or process payments on behalf of users. Razorpay is planned for checkout and subscription billing for the product's own Pro plan. The initial release uses synthetic, manually entered, and CSV-imported financial data; direct bank integrations are out of scope for that release.

Financial insights and anomaly predictions are informational. They are not professional financial advice or definitive fraud determinations.

## Planned capabilities

- Google, Apple, and email/password sign-in, with protected sessions and APIs.
- Income, expenditure, cash-flow, category, budget, and transaction views.
- Manual transaction entry and CSV import, categorization, duplicate detection, search, filters, and sorting.
- Unusual transaction detection, spending analysis, explainable alerts, and monthly expenditure forecasts.
- A conversational assistant that retrieves user-scoped financial data through tools.
- Razorpay Pro subscription checkout, payment verification, webhooks, subscription management, and payment history.
- CUDA C++ and RAPIDS cuDF experiments for parallel feature extraction, aggregation, and batch anomaly analysis, with reproducible CPU/GPU benchmarks.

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
| Hosting | Cloud infrastructure (provider TBD) |

See [the documentation index](docs/README.md) for product, architecture, security, development, API, and decision documents.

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
└── README.md
```

The layout is a plan; these application directories are not present yet.

## Development setup (planned)

Prerequisites: Node.js LTS, Python 3.12, pnpm, Docker Desktop, PostgreSQL, and Redis.

Once the application source and dependency manifests exist, the intended local workflow is:

1. Copy `.env.example` to `.env` and populate local development values. Never commit `.env` or real credentials.
2. Start local infrastructure with `docker compose up -d`.
3. Install frontend dependencies in `frontend/` with `pnpm install`, then run `pnpm dev`.
4. Create and activate a Python 3.12 virtual environment in `backend/`, install the project's declared dependencies, run `alembic upgrade head`, then start FastAPI with `uvicorn app.main:app --reload`.

The commands are a plan from the project brief and will need to be aligned with the actual manifests and compose configuration when implementation is added. See [Development guide](docs/development.md).

## Roadmap

- [ ] Full-stack application foundation
- [ ] Google and Apple authentication
- [ ] Financial account and transaction management
- [ ] CSV import and processing
- [ ] Financial analytics dashboard
- [ ] Razorpay payment integration and subscription management
- [ ] ML anomaly detection and forecasting
- [ ] AI-powered financial assistant
- [ ] CUDA C++ implementation and RAPIDS GPU integration
- [ ] CPU vs GPU benchmarking
- [ ] Cloud deployment
- [ ] Documentation and testing

## Security and privacy direction

The design calls for Firebase identity verification, backend-enforced authorization, user-scoped database access, payment signature verification, validated and idempotent webhooks, environment-based secret management, input validation, and API rate limiting. FinAnalytics will not store raw card details or bank credentials. See [Security and data handling](docs/security-and-data.md) for controls to implement and open policy questions.

## License and ownership

TBD.
