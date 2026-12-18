from datetime import datetime
from typing import Literal

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ActivityFeedback(Base):
    __tablename__ = "activity_feedback"
    __table_args__ = (UniqueConstraint("user_id", "transaction_id", name="uq_activity_feedback_user_transaction"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False)
    decision: Mapped[Literal["expected", "not_useful"]] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class PayeePreference(Base):
    __tablename__ = "payee_preferences"
    __table_args__ = (UniqueConstraint("user_id", "payee_key", name="uq_payee_preference_user_payee"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    payee_key: Mapped[str] = mapped_column(String(240), nullable=False)
    payee_name: Mapped[str] = mapped_column(String(240), nullable=False)
    preference: Mapped[Literal["trusted", "recurring"]] = mapped_column(String(16), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
