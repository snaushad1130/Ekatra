"""Let an administrator flag a group campaign."""

import sqlalchemy as sa
from alembic import op

revision = "0023_group_flagged"
down_revision = "0022_category_enabled"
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
    if not _has_column(bind, "groups", "flagged"):
        op.add_column(
            "groups",
            sa.Column("flagged", sa.Boolean(), nullable=False, server_default="0"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    if _has_column(bind, "groups", "flagged"):
        op.drop_column("groups", "flagged")
