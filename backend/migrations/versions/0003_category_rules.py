"""Store user specific payee categories."""
from alembic import op
import sqlalchemy as sa

revision = "0003_category_rules"
down_revision = "0002_activity_review"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "category_rules",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.String(128), nullable=False),
        sa.Column("payee_key", sa.String(240), nullable=False),
        sa.Column("payee_name", sa.String(240), nullable=False),
        sa.Column("category", sa.String(80), nullable=False),
        sa.UniqueConstraint("user_id", "payee_key", name="uq_category_rule_user_payee"),
    )
    op.create_index("ix_category_rules_user_id", "category_rules", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_category_rules_user_id", table_name="category_rules")
    op.drop_table("category_rules")
