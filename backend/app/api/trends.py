from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import extract, func, select
from sqlalchemy.orm import Session

from app.api.transactions import month_bounds
from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.transaction import Transaction

router = APIRouter(prefix="/api/v1", tags=["trends"])


def month_at(index: int) -> date:
    return date(index // 12, index % 12 + 1, 1)


@router.get("/trends")
def monthly_trends(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    months: int = Query(default=6, ge=3, le=12),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    end_month, _ = month_bounds(month)
    index = end_month.year * 12 + end_month.month - 1
    # Include one preceding month for comparisons at the left edge.
    start = month_at(index - months)
    end = month_at(index + 1)
    year = extract("year", Transaction.transaction_date)
    number = extract("month", Transaction.transaction_date)
    rows = db.execute(
        select(year, number, Transaction.direction, Transaction.category, func.sum(Transaction.amount_paise))
        .where(Transaction.user_id == user_id, Transaction.transaction_date >= start, Transaction.transaction_date < end)
        .group_by(year, number, Transaction.direction, Transaction.category)
    ).all()
    buckets = {}
    for row_year, row_month, direction, category, amount in rows:
        key = f"{int(row_year):04d}-{int(row_month):02d}"
        bucket = buckets.setdefault(key, {"inflow_paise": 0, "outflow_paise": 0, "categories": {}})
        if direction == "inflow":
            bucket["inflow_paise"] += int(amount)
        else:
            bucket["outflow_paise"] += int(amount)
            bucket["categories"][category] = int(amount)
    points = []
    for offset in range(index - months, index + 1):
        key = month_at(offset).strftime("%Y-%m")
        bucket = buckets.get(key, {"inflow_paise": 0, "outflow_paise": 0, "categories": {}})
        points.append({"month": key, "inflow_paise": bucket["inflow_paise"], "outflow_paise": bucket["outflow_paise"], "net_paise": bucket["inflow_paise"] - bucket["outflow_paise"], "categories": bucket["categories"]})
    return {"previous": points[0], "months": points[1:]}
