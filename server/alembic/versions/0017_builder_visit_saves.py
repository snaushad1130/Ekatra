"""A limit on builder confirm, reschedule, and decline saves."""

import sqlalchemy as sa
from alembic import op

revision = "0017_builder_visit_saves"
down_revision = "0016_buyer_enquiries"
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
    if _has_table(bind, "visit_save_attempts"):
        return
    op.create_table(
        "visit_save_attempts",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_visit_save_attempts_user_id"),
    )
    op.create_index(
        "ix_visit_save_attempts_user_id_created_at",
        "visit_save_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_visit_save_attempts_user_id_created_at",
        table_name="visit_save_attempts",
    )
    op.drop_table("visit_save_attempts")
