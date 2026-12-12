# Architecture

## Status

The following describes the architecture in the FinAnalytics project brief. No application source, infrastructure configuration, or architecture diagrams are present in this repository yet, so treat this as planned design rather than deployed behavior.

## System shape

FinAnalytics is planned as a modular monolithic backend with a separately deployable GPU processing worker. The main application handles authentication, financial records, subscription payments, and AI requests. Background workers process asynchronous or computationally intensive tasks. GPU execution uses remote NVIDIA GPU infrastructure; the main application must remain usable when GPU resources are unavailable.

## Planned components

| Component | Planned responsibility | Technology |
| --- | --- | --- |
| Frontend | User interface, dashboard, transaction workflows, assistant | Next.js, TypeScript, Tailwind CSS |
| Backend API | Authentication integration, authorization, user data, payments, AI requests | Python, FastAPI |
| Identity provider | Sign-in and identity verification | Firebase Authentication |
| Primary database | User profiles, transactions, insights, subscriptions | PostgreSQL, SQLAlchemy |
| Cache and job queue | Caching and asynchronous task dispatch | Redis, Celery |
| AI engine | Categorization, anomaly analysis, forecasts, assistant retrieval | scikit-learn, PyTorch (details TBD) |
| GPU engine | CUDA kernels and GPU data processing | CUDA C++, NVIDIA RAPIDS/cuDF |
| Payment provider | FinAnalytics Pro checkout and subscription payments | Razorpay |
| Infrastructure and CI | Containerized services and automated workflows | Docker, GitHub Actions; hosting provider TBD |

## Transaction intelligence pipeline

1. A user submits a manual transaction or uploads a CSV.
2. The backend validates the input and stores accepted transactions.
3. The intelligence engine derives financial features.
4. Machine learning models analyze patterns.
5. Supported batch workloads may be sent to remote GPU workers.
6. Results are persisted and exposed through user-scoped APIs.
7. The frontend presents analytics, alerts, and forecasts.

Exact schemas, task boundaries, consistency behavior, retry policy, and model lifecycle are TBD and should be decided during implementation.

## Trust and integration boundaries

- Firebase Authentication establishes identity; the backend must enforce authorization for each resource.
- Financial records belong to the authenticated user and must be scoped at the API and data access layers.
- Razorpay handles checkout for the product subscription. The platform should verify payment signatures and validate/idempotently process webhooks.
- Remote GPU infrastructure is optional to the core product path. Define what is processed remotely, how it is protected, and how jobs fall back or fail when GPU service is unavailable.
- There are no planned direct bank connections in the initial release.

## Deployment and operations

- Local dependencies: PostgreSQL and Redis, planned to run with Docker Compose.
- Application deployment: cloud infrastructure; provider and environments TBD.
- GPU worker deployment: remote NVIDIA GPU infrastructure; provider and operational ownership TBD.
- Monitoring, alerting, backup/recovery, capacity targets, and runbooks: TBD.

## Design questions

- What data is sent to GPU workers, and what network, encryption, retention, and access controls apply?
- Which jobs can use CPU fallback, and what latency/availability expectations apply?
- How are transaction imports atomic, resumable, and reported to the user?
- How are model versions, evaluation results, and reproducibility tracked?
- What are the canonical transaction and subscription state models?
