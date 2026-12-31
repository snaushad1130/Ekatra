"""Buyer-created groups and a create-attempt limit."""

import sqlalchemy as sa
from alembic import op

revision = "0030_buyer_groups"
down_revision = "0029_password_reset"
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
    if not _has_column(bind, "groups", "creator_user_id"):
        op.add_column("groups", sa.Column("creator_user_id", sa.BigInteger(), nullable=True))
        op.create_foreign_key(
            "fk_groups_creator_user_id",
            "groups",
            "users",
            ["creator_user_id"],
            ["id"],
        )
        op.create_index("ix_groups_creator_user_id", "groups", ["creator_user_id"])
    if _has_table(bind, "group_create_attempts"):
        return
    op.create_table(
        "group_create_attempts",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("ip", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_group_create_attempts"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_group_create_attempts_user_id"),
    )
    op.create_index(
        "ix_group_create_attempts_user_id_created_at",
        "group_create_attempts",
        ["user_id", "created_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_group_create_attempts_user_id_created_at", table_name="group_create_attempts")
    op.drop_table("group_create_attempts")
    op.drop_index("ix_groups_creator_user_id", table_name="groups")
    op.drop_constraint("fk_groups_creator_user_id", "groups", type_="foreignkey")
    op.drop_column("groups", "creator_user_id")
