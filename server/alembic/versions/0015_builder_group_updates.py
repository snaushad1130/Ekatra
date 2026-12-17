"""Posted updates a builder saves on a group."""

import sqlalchemy as sa
from alembic import op

revision = "0015_builder_group_updates"
down_revision = "0014_builder_offers"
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
    if _has_column(bind, "groups", "updates"):
        return
    op.execute("ALTER TABLE groups ADD COLUMN updates JSON NOT NULL DEFAULT ('[]')")


def downgrade() -> None:
    op.drop_column("groups", "updates")
