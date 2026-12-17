"""Stored charges for a listing, and a pricing-save limit."""

import sqlalchemy as sa
from alembic import op

revision = "0013_builder_pricing"
down_revision = "0012_builder_listings"
branch_labels = None
depends_on = None


def _has_column(bind, table: str, column: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column"
        ),
        {"table": table, "column": column},
    ).scalar()
    return bool(found)


def _has_table(bind, table: str) -> bool:
    found = bind.execute(
        sa.text(
            "SELECT COUNT(*) FROM information_schema.TABLES "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table"
        ),
        {"table": table},
    ).scalar()
    return bool(found)


def upgrade() -> None:
    bind = op.get_bind()
    if not _has_column(bind, "properties", "pricing"):
        op.add_column("properties", sa.Column("pricing", sa.JSON(), nullable=True))
    if _has_table(bind, "pricing_save_attempts"):
        return
    op.create_table(
        "pricing_save_attempts",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_pricing_save_attempts_user_id"),
    )
    op.create_index(
        "ix_pricing_save_attempts_user_id_created_at",
        "pricing_save_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_pricing_save_attempts_user_id_created_at",
        table_name="pricing_save_attempts",
    )
    op.drop_table("pricing_save_attempts")
    op.drop_column("properties", "pricing")
