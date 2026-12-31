"""Let an administrator hide a property category."""

import sqlalchemy as sa
from alembic import op

revision = "0022_category_enabled"
down_revision = "0021_buyer_deactivated"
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


def upgrade() -> None:
    bind = op.get_bind()
    if not _has_column(bind, "categories", "enabled"):
        op.add_column(
            "categories",
            sa.Column("enabled", sa.Boolean(), nullable=False, server_default="1"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    if _has_column(bind, "categories", "enabled"):
        op.drop_column("categories", "enabled")
