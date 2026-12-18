from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.imports import router as imports_router
from app.api.activity_review import router as activity_review_router
from app.api.transactions import router as transactions_router
from app.api.trends import router as trends_router
from app.api.categorization import router as categorization_router
from app.core.config import get_settings

settings = get_settings()
app = FastAPI(title="FinAnalytics API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(transactions_router)
app.include_router(imports_router)
app.include_router(activity_review_router)
app.include_router(trends_router)
app.include_router(categorization_router)


@app.get("/health", tags=["health"])
def health() -> dict[str, str]:
    return {"status": "ok"}
