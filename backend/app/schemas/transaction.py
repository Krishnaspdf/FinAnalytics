from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class TransactionCreate(BaseModel):
    transaction_date: date
    description: str = Field(min_length=1, max_length=240)
    amount_rupees: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    direction: Literal["inflow", "outflow"]
    category: str = Field(default="Uncategorized", min_length=1, max_length=80)
    remember_category: bool = False

    @field_validator("description", "category")
    @classmethod
    def trim_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be blank")
        return cleaned


class TransactionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    transaction_date: date
    description: str
    amount_paise: int
    direction: Literal["inflow", "outflow"]
    category: str
    created_at: datetime


class CategoryTotal(BaseModel):
    category: str
    amount_paise: int


class MonthlySummary(BaseModel):
    month: str
    currency: Literal["INR"] = "INR"
    inflow_paise: int
    outflow_paise: int
    net_paise: int
    category_totals: list[CategoryTotal]
