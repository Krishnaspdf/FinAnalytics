import re

from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.category_rule import CategoryRule

CATEGORIES = ("Food", "Transport", "Housing", "Shopping", "Health", "Salary", "Family", "Other", "Uncategorized")

KEYWORDS = {
    "Food": ("swiggy", "zomato", "restaurant", "cafe", "grocery", "groceries", "food", "pizza", "milk", "bakery"),
    "Transport": ("uber", "ola", "rapido", "metro", "fuel", "petrol", "diesel", "toll", "parking", "irctc"),
    "Housing": ("rent", "electricity", "water bill", "gas bill", "maintenance", "housing"),
    "Shopping": ("amazon", "flipkart", "myntra", "ajio", "shopping", "meesho"),
    "Health": ("pharmacy", "hospital", "clinic", "apollo", "medicine", "health", "medical"),
    "Family": ("family", "mother", "father", "sister", "brother"),
    "Salary": ("salary", "payroll", "wages"),
}


def payee_key(description: str) -> str:
    return re.sub(r"[\W_]+", " ", description.casefold(), flags=re.UNICODE).strip()


def load_rules(db: Session, user_id: str) -> dict[str, str]:
    return {rule.payee_key: rule.category for rule in db.scalars(select(CategoryRule).where(CategoryRule.user_id == user_id))}


def suggest_category(description: str, direction: str, rules: dict[str, str]) -> tuple[str | None, str | None]:
    key = payee_key(description)
    if key in rules:
        return rules[key], "Saved payee rule"
    for category, words in KEYWORDS.items():
        if category == "Salary" and direction != "inflow":
            continue
        for word in words:
            if re.search(r"(?<!\w)" + re.escape(word) + r"(?!\w)", key):
                return category, f"Description matches {word}"
    return None, None


def apply_suggestion(description: str, direction: str, category: str, rules: dict[str, str]) -> str:
    if category.strip().casefold() not in {"", "uncategorized"}:
        return category
    suggestion, _ = suggest_category(description, direction, rules)
    return suggestion or "Uncategorized"


def remember_category(db: Session, user_id: str, description: str, category: str) -> None:
    key = payee_key(description)
    if not key or category not in CATEGORIES or category == "Uncategorized":
        raise HTTPException(status_code=422, detail="Choose a category and a payee to remember")
    rule = db.scalar(select(CategoryRule).where(CategoryRule.user_id == user_id, CategoryRule.payee_key == key))
    if rule:
        rule.category = category
        rule.payee_name = description
    else:
        db.add(CategoryRule(user_id=user_id, payee_key=key, payee_name=description, category=category))
