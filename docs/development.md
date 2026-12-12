# Development guide

## Current repository state

This repository currently contains documentation only. The commands below are the planned workflow from the project brief and will need to be checked against the actual dependency manifests, scripts, and Docker Compose configuration when application code is added.

## Planned prerequisites

- Node.js LTS
- Python 3.12
- pnpm
- Docker Desktop
- PostgreSQL
- Redis

## Planned local setup

1. Clone the project repository. The final repository URL is TBD.
2. Copy `.env.example` to `.env` and configure local values. Never commit `.env` or use production credentials locally.
3. Start local infrastructure with `docker compose up -d`.
4. In `frontend/`, install dependencies with `pnpm install` and start the frontend with `pnpm dev`.
5. In `backend/`, create and activate a Python 3.12 virtual environment, install dependencies from the project's declared manifest, run `alembic upgrade head`, and start the API with `uvicorn app.main:app --reload`.

Example backend environment setup:

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
# Install from the dependency manifest once it is committed.
alembic upgrade head
uvicorn app.main:app --reload
```

## Planned project layout

```text
frontend/       Next.js, TypeScript, Tailwind CSS
backend/        FastAPI application, SQLAlchemy models and migrations
ai-engine/      ML and financial intelligence components
gpu-engine/    CUDA C++ and RAPIDS workloads (planned remote execution)
infrastructure/ Docker and deployment configuration
docs/           Project documentation
.github/        GitHub Actions workflows
```

The folders above are planned and do not all exist yet.

## Commands to define when code is added

| Task | Command/source |
| --- | --- |
| Install dependencies | `pnpm install` in `frontend/`; backend command depends on selected manifest |
| Start local infrastructure | `docker compose up -d` |
| Run frontend | `pnpm dev` in `frontend/` |
| Run backend | `uvicorn app.main:app --reload` in `backend/` |
| Apply database migrations | `alembic upgrade head` in `backend/` |
| Format, lint, and run checks | TBD; define in project scripts and CI |

## Development data and secrets

Use synthetic financial data during development. Keep credentials in local environment configuration backed by an approved secret-handling process; never commit secrets, raw payment credentials, or real customer data.

## Contribution workflow

Review requirements and changes before merge. The repository's branch, review, release, and CI policies are TBD. Document behavior and operational changes alongside implementation.
