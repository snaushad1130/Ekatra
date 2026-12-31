"""Store recently viewed listings, group invitations, and public contact fields."""

import sqlalchemy as sa
from alembic import op

revision = "0032_live_catalog"
down_revision = "0031_project_media"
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
    if _has_table(bind, "platform_settings"):
        if not _has_column(bind, "platform_settings", "support_email"):
            op.add_column(
                "platform_settings",
                sa.Column("support_email", sa.String(255), nullable=False, server_default=""),
            )
        if not _has_column(bind, "platform_settings", "support_phone"):
            op.add_column(
                "platform_settings",
                sa.Column("support_phone", sa.String(32), nullable=False, server_default=""),
            )
        if not _has_column(bind, "platform_settings", "support_hours"):
            op.add_column(
                "platform_settings",
                sa.Column("support_hours", sa.String(120), nullable=False, server_default=""),
            )
        if not _has_column(bind, "platform_settings", "support_address"):
            op.add_column(
                "platform_settings",
                sa.Column("support_address", sa.String(200), nullable=False, server_default=""),
            )
    if not _has_table(bind, "recently_viewed"):
        op.create_table(
            "recently_viewed",
            sa.Column("user_id", sa.BigInteger(), nullable=False),
            sa.Column("property_id", sa.BigInteger(), nullable=False),
            sa.Column("viewed_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.PrimaryKeyConstraint("user_id", "property_id", name="pk_recently_viewed"),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_recently_viewed_user_id"),
            sa.ForeignKeyConstraint(["property_id"], ["properties.id"], name="fk_recently_viewed_property_id"),
        )
        op.create_index(
            "ix_recently_viewed_user_viewed_at",
            "recently_viewed",
            ["user_id", "viewed_at"],
        )
    if not _has_table(bind, "group_invites"):
        op.create_table(
            "group_invites",
            sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
            sa.Column("group_id", sa.BigInteger(), nullable=False),
            sa.Column("inviter_user_id", sa.BigInteger(), nullable=False),
            sa.Column("channel", sa.String(20), nullable=False),
            sa.Column("recipient", sa.String(255), nullable=False, server_default=""),
            sa.Column("token_hash", sa.CHAR(64), nullable=False),
            sa.Column("status", sa.String(20), nullable=False),
            sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_group_invites"),
            sa.UniqueConstraint("token_hash", name="uq_group_invites_token_hash"),
            sa.ForeignKeyConstraint(["group_id"], ["groups.id"], name="fk_group_invites_group_id"),
            sa.ForeignKeyConstraint(["inviter_user_id"], ["users.id"], name="fk_group_invites_inviter_user_id"),
        )
        op.create_index("ix_group_invites_group_id", "group_invites", ["group_id"])


def downgrade() -> None:
    op.drop_index("ix_group_invites_group_id", table_name="group_invites")
    op.drop_table("group_invites")
    op.drop_index("ix_recently_viewed_user_viewed_at", table_name="recently_viewed")
    op.drop_table("recently_viewed")
    op.drop_column("platform_settings", "support_address")
    op.drop_column("platform_settings", "support_hours")
    op.drop_column("platform_settings", "support_phone")
    op.drop_column("platform_settings", "support_email")
