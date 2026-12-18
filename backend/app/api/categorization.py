from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.category_rule import CategoryRule
from app.models.transaction import Transaction
from app.services.categorization import CATEGORIES, payee_key, suggest_category

router = APIRouter(prefix="/api/v1/categorization", tags=["categorization"])
Category = Literal["Food", "Transport", "Housing", "Shopping", "Health", "Salary", "Family", "Other", "Uncategorized"]


@router.get("/review")
def review_categories(
    scope: Literal["uncategorized", "all"] = "uncategorized",
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    filters = [Transaction.user_id == user_id]
    if scope == "uncategorized":
        filters.append(func.lower(func.trim(Transaction.category)) == "uncategorized")
    total = db.scalar(select(func.count()).select_from(Transaction).where(*filters)) or 0
    rows = db.scalars(select(Transaction).where(*filters).order_by(Transaction.transaction_date.desc(), Transaction.id.desc()).offset(offset).limit(limit))
    rules = {rule.payee_key: rule.category for rule in db.scalars(select(CategoryRule).where(CategoryRule.user_id == user_id))}
    items = []
    for row in rows:
        suggestion, reason = suggest_category(row.description, row.direction, rules)
        items.append({"id": row.id, "description": row.description, "date": row.transaction_date.isoformat(), "category": row.category, "suggestion": suggestion, "reason": reason})
    return {"items": items, "total": total, "categories": CATEGORIES}


class Assignment(BaseModel):
    id: int = Field(gt=0)
    category: Category


class AssignCategories(BaseModel):
    assignments: list[Assignment] = Field(min_length=1, max_length=1000)
    remember: bool = False


@router.post("/assign")
def assign_categories(
    payload: AssignCategories,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    assignments = {item.id: item.category for item in payload.assignments}
    if len(assignments) != len(payload.assignments):
        raise HTTPException(status_code=422, detail="Duplicate transaction IDs")
    rows = list(db.scalars(select(Transaction).where(Transaction.user_id == user_id, Transaction.id.in_(assignments))))
    if len(rows) != len(assignments):
        raise HTTPException(status_code=404, detail="One or more transactions were not found")
    remembered = {}
    if payload.remember:
        for row in rows:
            key = payee_key(row.description)
            category = assignments[row.id]
            if not key or category == "Uncategorized":
                raise HTTPException(status_code=422, detail="Choose a category and a payee to remember")
            if key in remembered and remembered[key][0] != category:
                raise HTTPException(status_code=422, detail="A payee cannot have two remembered categories")
            remembered[key] = (category, row.description)
        existing = {rule.payee_key: rule for rule in db.scalars(select(CategoryRule).where(CategoryRule.user_id == user_id))}
        for key, (category, name) in remembered.items():
            if key in existing:
                existing[key].category = category
            else:
                db.add(CategoryRule(user_id=user_id, payee_key=key, payee_name=name, category=category))
    for row in rows:
        row.category = assignments[row.id]
    db.commit()
    return {"updated": len(rows), "rules_saved": len(remembered)}


@router.get("/rules")
def list_category_rules(user_id: str = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [{"id": rule.id, "payee": rule.payee_name, "category": rule.category} for rule in db.scalars(select(CategoryRule).where(CategoryRule.user_id == user_id).order_by(CategoryRule.payee_name))]


@router.delete("/rules/{rule_id}", status_code=204)
def delete_category_rule(rule_id: int, user_id: str = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    rule = db.scalar(select(CategoryRule).where(CategoryRule.id == rule_id, CategoryRule.user_id == user_id))
    if rule is None:
        raise HTTPException(status_code=404, detail="Rule not found")
    db.delete(rule)
    db.commit()
    return Response(status_code=204)
