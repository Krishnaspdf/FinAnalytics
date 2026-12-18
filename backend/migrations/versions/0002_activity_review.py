"""Persist activity review decisions and reusable payee preferences."""
from alembic import op
import sqlalchemy as sa

revision = "0002_activity_review"
down_revision = "0001_transactions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "activity_feedback",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.String(length=128), nullable=False),
        sa.Column("transaction_id", sa.Integer(), sa.ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("decision", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "transaction_id", name="uq_activity_feedback_user_transaction"),
    )
    op.create_index("ix_activity_feedback_user_id", "activity_feedback", ["user_id"])
    op.create_table(
        "payee_preferences",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.String(length=128), nullable=False),
        sa.Column("payee_key", sa.String(length=240), nullable=False),
        sa.Column("payee_name", sa.String(length=240), nullable=False),
        sa.Column("preference", sa.String(length=16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "payee_key", name="uq_payee_preference_user_payee"),
    )
    op.create_index("ix_payee_preferences_user_id", "payee_preferences", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_payee_preferences_user_id", table_name="payee_preferences")
    op.drop_table("payee_preferences")
    op.drop_index("ix_activity_feedback_user_id", table_name="activity_feedback")
    op.drop_table("activity_feedback")
