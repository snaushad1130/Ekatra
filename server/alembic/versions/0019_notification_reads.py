"""Which builder notification rows an account has opened."""

import sqlalchemy as sa
from alembic import op

revision = "0019_notification_reads"
down_revision = "0018_builder_profile"
branch_labels = None
depends_on = None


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
    if _has_table(bind, "notification_reads"):
        return
    op.create_table(
        "notification_reads",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("source_key", sa.String(40), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_notification_reads_user_id"),
        sa.UniqueConstraint("user_id", "source_key", name="uq_notification_reads_user_key"),
    )


def downgrade() -> None:
    op.drop_table("notification_reads")
