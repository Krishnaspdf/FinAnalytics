import hashlib
import json
import re
import uuid
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.core.redis_store import get_redis
from app.models.transaction import Transaction
from app.schemas.imports import ColumnMapping, ImportConfirm, ImportResult
from app.services.import_parser import ImportParseError, parse_statement
from app.services.categorization import apply_suggestion, load_rules, suggest_category

router = APIRouter(prefix="/api/v1/imports", tags=["imports"])
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
PREVIEW_TTL_SECONDS = 30 * 60
MAX_REPORTED_ERRORS = 50


def _preview_key(user_id: str, preview_id: str) -> str:
    return f"finanalytics:import-preview:{user_id}:{preview_id}"


def _validate_signature(extension: str, data: bytes) -> None:
    if extension == ".pdf" and not data.startswith(b"%PDF-"):
        raise ImportParseError("The selected file is not a valid PDF.")
    if extension == ".xlsx" and not data.startswith(b"PK"):
        raise ImportParseError("The selected file is not a valid .xlsx workbook.")
    if extension == ".xls" and not data.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
        raise ImportParseError("The selected file is not a valid .xls workbook.")


def _parse_date(value: str) -> date:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("date is blank")
    try:
        return datetime.fromisoformat(cleaned.replace("Z", "+00:00")).date()
    except ValueError:
        pass
    for fmt in (
        "%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%d/%m/%y",
        "%d-%m-%y", "%d %b %Y", "%d-%b-%Y", "%d %B %Y", "%Y/%m/%d",
        "%d %b, %Y", "%d-%b-%y", "%d %b %y",
    ):
        try:
            return datetime.strptime(cleaned, fmt).date()
        except ValueError:
            continue
    raise ValueError("date format not recognized")


def _parse_amount(value: str) -> tuple[Decimal | None, str | None]:
    cleaned = value.strip()
    if not cleaned or cleaned in {"-", "—", "–"}:
        return None, None
    lowered = cleaned.casefold()
    direction = "inflow" if re.search(r"\b(cr|credit)\b", lowered) else None
    if direction is None and re.search(r"\b(dr|debit)\b", lowered):
        direction = "outflow"
    negative = (
        cleaned.startswith("-")
        or (cleaned.startswith("(") and cleaned.endswith(")"))
        or cleaned.endswith("-")
    )
    cleaned = re.sub(r"(?i)\b(inr|rs\.?|dr|cr|debit|credit)\b", "", cleaned)
    cleaned = cleaned.replace("₹", "").replace(",", "")
    cleaned = "".join(cleaned.split()).rstrip(".")
    cleaned = cleaned.strip("()")
    if cleaned.endswith("-"):
        cleaned = cleaned[:-1]
    if cleaned.startswith("−"):
        cleaned = "-" + cleaned[1:]
    try:
        amount = Decimal(cleaned)
    except InvalidOperation:
        raise ValueError("amount format not recognized") from None
    if amount < 0:
        negative = True
        amount = abs(amount)
    if negative and direction is None:
        direction = "outflow"
    return amount, direction


def _parse_direction(value: str) -> str:
    normalized = re.sub(r"[^a-z]", "", value.casefold())
    if normalized in {"cr", "credit", "in", "inflow", "income", "deposit", "received", "moneyin"}:
        return "inflow"
    if normalized in {"dr", "debit", "out", "outflow", "expense", "withdrawal", "payment", "moneyout"}:
        return "outflow"
    raise ValueError("direction must indicate debit/outflow or credit/inflow")


def _value(row: list[str], index: int | None) -> str:
    if index is None:
        return ""
    return row[index].strip() if index < len(row) else ""


def _fingerprint(transaction_date: date, description: str, amount_paise: int, direction: str) -> str:
    normalized_description = re.sub(r"\W+", " ", description.casefold()).strip()
    material = f"{transaction_date.isoformat()}|{normalized_description}|{amount_paise}|{direction}"
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def _normalize_row(row: list[str], mapping: dict[str, Any]) -> dict[str, Any]:
    transaction_date = _parse_date(_value(row, mapping["date_index"]))
    description = _value(row, mapping["description_index"]).strip()
    if not description:
        raise ValueError("description is blank")
    if len(description) > 240:
        description = description[:240]

    if mapping.get("amount_index") is not None:
        amount, amount_direction = _parse_amount(_value(row, mapping["amount_index"]))
        if amount is None:
            raise ValueError("amount is blank")
        if mapping.get("direction_index") is not None:
            direction = _parse_direction(_value(row, mapping["direction_index"]))
        else:
            direction = amount_direction or mapping["default_direction"]
    else:
        debit, _ = _parse_amount(_value(row, mapping.get("debit_index")))
        credit, _ = _parse_amount(_value(row, mapping.get("credit_index")))
        debit = debit or Decimal(0)
        credit = credit or Decimal(0)
        if debit > 0 and credit > 0:
            raise ValueError("both debit and credit columns contain an amount")
        if debit <= 0 and credit <= 0:
            raise ValueError("debit and credit are blank or zero")
        amount, direction = (debit, "outflow") if debit > 0 else (credit, "inflow")

    paise = int((amount * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    if paise <= 0:
        raise ValueError("amount must be greater than zero")
    category = _value(row, mapping.get("category_index")) or "Uncategorized"
    return {
        "transaction_date": transaction_date,
        "description": description,
        "amount_paise": paise,
        "direction": direction,
        "category": category[:80],
    }


@router.post("/preview", status_code=status.HTTP_200_OK)
async def preview_import(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user),
) -> dict[str, Any]:
    filename = file.filename or "statement"
    extension = filename.rsplit(".", maxsplit=1)[-1].casefold() if "." in filename else ""
    extension = f".{extension}"
    try:
        data = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="Files must be 10 MB or smaller.")
        _validate_signature(extension, data)
        parsed = parse_statement(filename, data)
    except ImportParseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    finally:
        await file.close()

    preview_id = str(uuid.uuid4())
    payload = json.dumps({"columns": parsed.columns, "rows": parsed.rows}, ensure_ascii=False)
    try:
        get_redis().set(_preview_key(user_id, preview_id), payload, ex=PREVIEW_TTL_SECONDS)
    except RedisError:
        raise HTTPException(
            status_code=503,
            detail="Temporary import storage is unavailable. Make sure Redis is running and retry.",
        ) from None
    return {
        "preview_id": preview_id,
        "filename": filename[:180],
        "format": parsed.format,
        "columns": parsed.columns,
        "sample_rows": parsed.rows[:10],
        "total_rows": len(parsed.rows),
        "expires_in_seconds": PREVIEW_TTL_SECONDS,
    }


@router.delete("/preview/{preview_id}", status_code=status.HTTP_204_NO_CONTENT)
def discard_preview(preview_id: str, user_id: str = Depends(get_current_user)) -> None:
    try:
        get_redis().delete(_preview_key(user_id, preview_id))
    except RedisError:
        raise HTTPException(status_code=503, detail="Temporary import storage is unavailable.") from None


@router.post("/preview/{preview_id}/categories")
def preview_categories(
    preview_id: str,
    mapping: ColumnMapping,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    try:
        stored = get_redis().get(_preview_key(user_id, preview_id))
    except RedisError:
        raise HTTPException(status_code=503, detail="Temporary import storage is unavailable.") from None
    if stored is None:
        raise HTTPException(status_code=404, detail="This preview expired. Upload the file again.")
    try:
        preview = json.loads(stored)
    except json.JSONDecodeError:
        raise HTTPException(status_code=410, detail="This preview is no longer available.") from None
    indices = [value for value in mapping.model_dump().values() if isinstance(value, int)]
    if any(index >= len(preview["columns"]) for index in indices):
        raise HTTPException(status_code=422, detail="A mapped column is not in this file.")
    rules = load_rules(db, user_id)
    results = []
    for row in preview["rows"][:10]:
        try:
            item = _normalize_row(row, mapping.model_dump())
            if item["category"].casefold() != "uncategorized":
                results.append({"category": item["category"], "reason": "Statement category"})
            else:
                category, reason = suggest_category(item["description"], item["direction"], rules)
                results.append({"category": category or "Uncategorized", "reason": reason or "No match"})
        except (ValueError, InvalidOperation):
            results.append({"category": "Uncategorized", "reason": "Invalid row"})
    return results


@router.post("/preview/{preview_id}/confirm", response_model=ImportResult)
def confirm_import(
    preview_id: str,
    payload: ImportConfirm,
    user_id: str = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ImportResult:
    try:
        stored = get_redis().get(_preview_key(user_id, preview_id))
    except RedisError:
        raise HTTPException(status_code=503, detail="Temporary import storage is unavailable.") from None
    if stored is None:
        raise HTTPException(status_code=404, detail="This preview expired or was already imported. Upload the file again.")
    try:
        preview = json.loads(stored)
    except json.JSONDecodeError:
        get_redis().delete(_preview_key(user_id, preview_id))
        raise HTTPException(status_code=410, detail="This preview is no longer available. Upload the file again.") from None

    columns: list[str] = preview["columns"]
    rows: list[list[str]] = preview["rows"]
    mapping = payload.mapping.model_dump()
    indices = [value for value in mapping.values() if isinstance(value, int)]
    if any(index >= len(columns) for index in indices):
        raise HTTPException(status_code=422, detail="A mapped column is not in this file.")

    valid: list[tuple[int, dict[str, Any]]] = []
    invalid_rows: list[dict[str, str | int]] = []
    for row_number, row in enumerate(rows, start=1):
        try:
            transaction = _normalize_row(row, mapping)
            valid.append((row_number, transaction))
        except (ValueError, InvalidOperation) as exc:
            if len(invalid_rows) < MAX_REPORTED_ERRORS:
                invalid_rows.append({"row": row_number, "reason": str(exc)})

    if not valid:
        examples = "; ".join(
            f"row {item['row']}: {item['reason']}" for item in invalid_rows[:5]
        )
        detail = "No transaction rows matched the selected columns."
        if examples:
            detail += f" Check the mapping. Examples: {examples}."
        raise HTTPException(status_code=422, detail=detail)

    first_date = min(item["transaction_date"] for _, item in valid)
    last_date = max(item["transaction_date"] for _, item in valid)
    existing = db.scalars(
        select(Transaction).where(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= first_date,
            Transaction.transaction_date <= last_date,
        )
    ).all()
    seen = {
        _fingerprint(item.transaction_date, item.description, item.amount_paise, item.direction)
        for item in existing
    }

    imported = 0
    duplicates_skipped = 0
    category_rules = load_rules(db, user_id) if payload.auto_categorize else {}
    for _, item in valid:
        fingerprint = _fingerprint(
            item["transaction_date"], item["description"], item["amount_paise"], item["direction"]
        )
        if fingerprint in seen and not payload.include_duplicates:
            duplicates_skipped += 1
            continue
        if payload.auto_categorize:
            item["category"] = apply_suggestion(item["description"], item["direction"], item["category"], category_rules)
        db.add(Transaction(user_id=user_id, **item))
        imported += 1
        seen.add(fingerprint)

    if imported:
        db.commit()
    get_redis().delete(_preview_key(user_id, preview_id))
    message = f"Imported {imported} transaction{'s' if imported != 1 else ''}."
    if duplicates_skipped:
        message += f" Skipped {duplicates_skipped} likely duplicate{'s' if duplicates_skipped != 1 else ''}."
    if invalid_rows:
        message += f" The first {len(invalid_rows)} invalid row(s) are listed for review."
    return ImportResult(
        imported=imported,
        duplicates_skipped=duplicates_skipped,
        invalid_rows=invalid_rows,
        message=message,
    )
