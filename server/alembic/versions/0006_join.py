"""Group join idempotency key and rate-limit attempts."""

import sqlalchemy as sa
from alembic import op

revision = "0006_join"
down_revision = "0005_contact"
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
    if not _has_column(bind, "group_members", "idempotency_key"):
        op.add_column("group_members", sa.Column("idempotency_key", sa.String(80), nullable=True))
        op.create_unique_constraint(
            "uq_group_members_idempotency_key",
            "group_members",
            ["idempotency_key"],
        )
    if not _has_table(bind, "join_attempts"):
        op.create_table(
            "join_attempts",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("ip", sa.String(64), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                nullable=False,
                server_default=sa.text("CURRENT_TIMESTAMP"),
            ),
            sa.PrimaryKeyConstraint("id", name="pk_join_attempts"),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
                name="fk_join_attempts_user_id",
            ),
        )
        op.create_index(
            "ix_join_attempts_user_id_created_at",
            "join_attempts",
            ["user_id", "created_at"],
        )


def downgrade() -> None:
    op.drop_index("ix_join_attempts_user_id_created_at", table_name="join_attempts")
    op.drop_table("join_attempts")
    op.drop_constraint("uq_group_members_idempotency_key", "group_members", type_="unique")
    op.drop_column("group_members", "idempotency_key")
