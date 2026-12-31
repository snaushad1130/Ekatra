"""Store why an approved builder was rejected, and when."""

import sqlalchemy as sa
from alembic import op

revision = "0020_builder_rejection"
down_revision = "0019_notification_reads"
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
    if not _has_column(bind, "builders", "rejection_reason"):
        op.add_column(
            "builders",
            sa.Column("rejection_reason", sa.String(240), nullable=False, server_default=""),
        )
    if not _has_column(bind, "builders", "rejected_at"):
        op.add_column("builders", sa.Column("rejected_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    if _has_column(bind, "builders", "rejected_at"):
        op.drop_column("builders", "rejected_at")
    if _has_column(bind, "builders", "rejection_reason"):
        op.drop_column("builders", "rejection_reason")
