from datetime import date
from decimal import Decimal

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

router = APIRouter(prefix="/api/v1", tags=["transactions"])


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
        category=payload.category,
    )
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
