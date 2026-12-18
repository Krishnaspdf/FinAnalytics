from datetime import date
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.transaction import Transaction
from app.schemas.transaction import (
    CategoryTotal,
    MonthlySummary,
    TransactionCreate,
    TransactionRead,
)
from app.services.categorization import apply_suggestion, load_rules, remember_category

router = APIRouter(prefix="/api/v1", tags=["transactions"])


@router.get("/ledger")
def search_ledger(
    search: str = Query(default="", max_length=240),
    category: str = Query(default="", max_length=80),
    direction: Literal["", "inflow", "outflow"] = "",
    date_from: date | None = None,
    date_to: date | None = None,
    sort: Literal["date", "amount", "payee"] = "date",
    order: Literal["asc", "desc"] = "desc",
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="Start date must be before end date")
    filters = [Transaction.user_id == user_id]
    if search.strip():
        filters.append(Transaction.description.icontains(search.strip(), autoescape=True))
    if category:
        filters.append(Transaction.category == category)
    if direction:
        filters.append(Transaction.direction == direction)
    if date_from:
        filters.append(Transaction.transaction_date >= date_from)
    if date_to:
        filters.append(Transaction.transaction_date <= date_to)
    column = {"date": Transaction.transaction_date, "amount": Transaction.amount_paise, "payee": func.lower(Transaction.description)}[sort]
    ordering = column.asc() if order == "asc" else column.desc()
    total = db.scalar(select(func.count()).select_from(Transaction).where(*filters)) or 0
    rows = list(db.scalars(select(Transaction).where(*filters).order_by(ordering, Transaction.id.desc()).offset(offset).limit(limit)))
    categories = list(db.scalars(select(Transaction.category).where(Transaction.user_id == user_id).distinct().order_by(Transaction.category)))
    return {"items": [TransactionRead.model_validate(row) for row in rows], "total": total, "categories": categories}


def month_bounds(month: str) -> tuple[date, date]:
    try:
        year_text, month_text = month.split("-", maxsplit=1)
        year, month_number = int(year_text), int(month_text)
        start = date(year, month_number, 1)
    except (ValueError, TypeError):
        raise HTTPException(status_code=422, detail="month must use YYYY-MM format") from None
    end = date(year + (month_number == 12), (month_number % 12) + 1, 1)
    return start, end


@router.get("/transactions", response_model=list[TransactionRead])
def list_transactions(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Transaction]:
    start, end = month_bounds(month)
    query = (
        select(Transaction)
        .where(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= start,
            Transaction.transaction_date < end,
        )
        .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .limit(500)
    )
    return list(db.scalars(query))


@router.post(
    "/transactions", response_model=TransactionRead, status_code=status.HTTP_201_CREATED
)
def create_transaction(
    payload: TransactionCreate,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Transaction:
    amount_paise = int(payload.amount_rupees * Decimal(100))
    transaction = Transaction(
        user_id=user_id,
        transaction_date=payload.transaction_date,
        description=payload.description,
        amount_paise=amount_paise,
        direction=payload.direction,
        category=apply_suggestion(payload.description, payload.direction, payload.category, load_rules(db, user_id)),
    )
    if payload.remember_category:
        remember_category(db, user_id, payload.description, payload.category)
    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    return transaction


@router.put("/transactions/{transaction_id}", response_model=TransactionRead)
def update_transaction(
    transaction_id: int,
    payload: TransactionCreate,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Transaction:
    transaction = db.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == user_id,
        )
    )
    if transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    transaction.transaction_date = payload.transaction_date
    transaction.description = payload.description
    transaction.amount_paise = int(payload.amount_rupees * Decimal(100))
    transaction.direction = payload.direction
    transaction.category = payload.category
    if payload.remember_category:
        remember_category(db, user_id, payload.description, payload.category)
    db.commit()
    db.refresh(transaction)
    return transaction


@router.delete("/transactions/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(
    transaction_id: int,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    transaction = db.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == user_id,
        )
    )
    if transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    db.delete(transaction)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/summary", response_model=MonthlySummary)
def monthly_summary(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MonthlySummary:
    start, end = month_bounds(month)
    filters = (
        Transaction.user_id == user_id,
        Transaction.transaction_date >= start,
        Transaction.transaction_date < end,
    )
    totals = db.execute(
        select(Transaction.direction, func.coalesce(func.sum(Transaction.amount_paise), 0))
        .where(*filters)
        .group_by(Transaction.direction)
    ).all()
    by_direction = {direction: int(amount) for direction, amount in totals}
    category_rows = db.execute(
        select(Transaction.category, func.sum(Transaction.amount_paise))
        .where(*filters, Transaction.direction == "outflow")
        .group_by(Transaction.category)
        .order_by(func.sum(Transaction.amount_paise).desc())
    ).all()
    inflow = by_direction.get("inflow", 0)
    outflow = by_direction.get("outflow", 0)
    return MonthlySummary(
        month=month,
        inflow_paise=inflow,
        outflow_paise=outflow,
        net_paise=inflow - outflow,
        category_totals=[
            CategoryTotal(category=category, amount_paise=int(amount))
            for category, amount in category_rows
        ],
    )
