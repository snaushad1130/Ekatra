"""Buyer profile photo path."""

import sqlalchemy as sa
from alembic import op

revision = "0009_profile_photo"
down_revision = "0008_visits"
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
    if _has_column(bind, "buyer_profiles", "photo_path"):
        return
    op.add_column("buyer_profiles", sa.Column("photo_path", sa.String(255), nullable=True))


def downgrade() -> None:
    op.drop_column("buyer_profiles", "photo_path")
