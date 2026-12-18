import re
from collections import defaultdict
from datetime import date
from statistics import median
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.activity_review import ActivityFeedback, PayeePreference
from app.models.transaction import Transaction
from app.api.transactions import month_bounds

router = APIRouter(prefix="/api/v1/activity-review", tags=["activity-review"])


def _payee_key(description: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", description.casefold()).strip()


@router.get("")
def get_activity_review(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    start, end = month_bounds(month)
    # Six-month window gives user-specific context without an unbounded scan.
    history_month = start.year * 12 + start.month - 1 - 6
    history_start = date(history_month // 12, history_month % 12 + 1, 1)
    rows = list(db.scalars(select(Transaction).where(
        Transaction.user_id == user_id,
        Transaction.transaction_date >= history_start,
        Transaction.transaction_date < end,
    ).order_by(Transaction.transaction_date.desc()).limit(3000)))
    current = [row for row in rows if start <= row.transaction_date < end]
    feedback = {item.transaction_id: item.decision for item in db.scalars(select(ActivityFeedback).where(ActivityFeedback.user_id == user_id))}
    prefs = list(db.scalars(select(PayeePreference).where(PayeePreference.user_id == user_id)))
    preference_by_key = {item.payee_key: item.preference for item in prefs}
    histories: dict[tuple[str, str, str], list[int]] = defaultdict(list)
    repeated: dict[str, list[Transaction]] = defaultdict(list)
    for row in rows:
        key = _payee_key(row.description)
        if row.transaction_date < start:
            histories[(row.direction, row.category.casefold(), key)].append(row.amount_paise)
        else:
            repeated[key].append(row)

    flags = []
    for row in current:
        key = _payee_key(row.description)
        if feedback.get(row.id) in {"expected", "not_useful"} or preference_by_key.get(key) in {"trusted", "recurring"}:
            continue
        reasons = []
        baseline = histories[(row.direction, row.category.casefold(), key)]
        if len(baseline) >= 5:
            usual = int(median(baseline))
            if row.amount_paise >= max(1_000_000, usual * 3):
                reasons.append({"code": "amount_outlier", "text": f"This is at least 3× your median {row.category.lower()} {row.direction} with this payee over the previous six months."})
        group = repeated[key]
        similar = [tx for tx in group if abs(tx.amount_paise - row.amount_paise) <= max(100, row.amount_paise * 0.15)]
        if len(similar) >= 3:
            reasons.append({"code": "repeated", "text": f"Similar payments to this payee appear {len(similar)} times this month."})
        if reasons:
            flags.append({"transaction_id": row.id, "description": row.description, "transaction_date": row.transaction_date.isoformat(), "amount_paise": row.amount_paise, "direction": row.direction, "category": row.category, "reasons": reasons, "history_samples": len(baseline)})
    return {"flags": flags, "preferences": [{"payee": item.payee_name, "preference": item.preference} for item in prefs]}


class FeedbackInput(BaseModel):
    decision: Literal["expected", "not_useful"]
    remember_as: Literal["none", "trusted", "recurring"] = "none"
    payee: str = Field(min_length=1, max_length=240)


@router.post("/{transaction_id}/feedback")
def save_activity_feedback(
    transaction_id: int,
    payload: FeedbackInput,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    transaction = db.scalar(select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == user_id))
    if transaction is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    existing = db.scalar(select(ActivityFeedback).where(ActivityFeedback.user_id == user_id, ActivityFeedback.transaction_id == transaction_id))
    if existing:
        existing.decision = payload.decision
    else:
        db.add(ActivityFeedback(user_id=user_id, transaction_id=transaction_id, decision=payload.decision))
    if payload.remember_as != "none":
        key = _payee_key(payload.payee)
        if not key:
            raise HTTPException(status_code=422, detail="Payee must contain letters or numbers")
        preference = db.scalar(select(PayeePreference).where(PayeePreference.user_id == user_id, PayeePreference.payee_key == key))
        if preference:
            preference.preference = payload.remember_as
            preference.payee_name = payload.payee.strip()
        else:
            db.add(PayeePreference(user_id=user_id, payee_key=key, payee_name=payload.payee.strip(), preference=payload.remember_as))
    db.commit()
    return {"status": "saved"}
