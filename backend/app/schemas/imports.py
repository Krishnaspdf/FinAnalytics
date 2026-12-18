from typing import Literal

from pydantic import BaseModel, Field, model_validator


class ColumnMapping(BaseModel):
    date_index: int = Field(ge=0)
    description_index: int = Field(ge=0)
    amount_index: int | None = Field(default=None, ge=0)
    debit_index: int | None = Field(default=None, ge=0)
    credit_index: int | None = Field(default=None, ge=0)
    direction_index: int | None = Field(default=None, ge=0)
    category_index: int | None = Field(default=None, ge=0)
    default_direction: Literal["inflow", "outflow"] = "outflow"

    @model_validator(mode="after")
    def has_amount_source(self):
        if self.amount_index is None and self.debit_index is None and self.credit_index is None:
            raise ValueError("Map an amount, debit, or credit column")
        if self.amount_index is not None and (self.debit_index is not None or self.credit_index is not None):
            raise ValueError("Use either one amount column or debit/credit columns")
        indices = [
            index
            for index in (
                self.date_index,
                self.description_index,
                self.amount_index,
                self.debit_index,
                self.credit_index,
                self.direction_index,
                self.category_index,
            )
            if index is not None
        ]
        if len(indices) != len(set(indices)):
            raise ValueError("Each transaction field must use a different column")
        return self


class ImportConfirm(BaseModel):
    mapping: ColumnMapping
    include_duplicates: bool = False
    auto_categorize: bool = True


class ImportResult(BaseModel):
    imported: int
    duplicates_skipped: int
    invalid_rows: list[dict[str, str | int]]
    message: str
