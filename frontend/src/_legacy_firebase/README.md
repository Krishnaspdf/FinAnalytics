# Legacy frontend code (Firebase + Python API era)

These files were part of the Python/FastAPI backend and Firebase auth. Kept for reference during the Go + Mongo ledger rebuild. **Do not import from here** — none of these endpoints exist on the current API.

- `FinAnalyticsApp.tsx` — monolithic dashboard shell used when `/app` was the whole app
- `MonthlyTrends.tsx`, `CategoryReview.tsx`, `StatementImport.tsx` — feature panels
- `api.ts` — fetch client wrapping the removed `/api/v1/transactions`, `/summary`, `/trends`, `/activity-review`, `/categorization`, `/imports` routes

See `docs/decisions/0001-go-mongo-stack.md`. Safe to delete once the ledger endpoints are rebuilt in Go.
